import { afterAll, beforeAll, expect, test } from "bun:test";
import {
  type ApprovalView,
  type OAuthStartView,
  type SourceAuthDetectionView,
  type SourceView,
  workspaceAt,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { googleTransport } from "@/modules/google/utils/google-fetch";
import { updateOAuth } from "@/modules/sources/repositories/source.repository";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { FAKE_ACCESS_TOKEN, GOOD_CODE, startFakeMcp, withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

const address = "https://gmailmcp.googleapis.com/mcp/v1";
const client = { clientId: "workspace.apps.test", clientSecret: "test-web-client-secret" };
const scopes = ["gmail.readonly", "gmail.compose", "gmail.modify"].map((s) => "https://www.googleapis.com/auth/" + s);
const scope = scopes.join(" ");
const opaque = "continuation-for-a-single-message";
const preview = "Send to alice@example.com?";
const restore = googleTransport.fetch;
const restores: (() => void)[] = [];
let owner: TestAccount;
const post = (path: string, json?: unknown) => call(path, { method: "POST", cookie: owner.cookie, json });
const patch = (name: string, json: unknown) =>
  call("/v1/sources/" + name, { method: "PATCH", cookie: owner.cookie, json });
const answer = (id: string, allow = true) => post("/v1/approvals/" + id + "/consent", { allow });
const calls: Record<string, unknown>[] = [];
const tokens: URLSearchParams[] = [];
const auth: (string | null)[] = [];
let closedList = false;
let revoked = false;
const wire: { method: string; params: Record<string, unknown>; protocol: string | null }[] = [];
const stateOf = (id: string) =>
  db.query<{ state: string | null }, [string]>("SELECT service_state AS state FROM tool_approvals WHERE id=?").get(id)
    ?.state;

beforeAll(async () => {
  restores.push(withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true), withEnv("RUNELAY_ENABLE_EXECUTE", true));
  owner = await signUp("Workspace Owner");
  googleTransport.fetch = async (input, init) => {
    if (new URL(input).pathname === "/token") {
      const form = new URLSearchParams(String(init?.body));
      tokens.push(form);
      if (revoked) return Response.json({ error: "invalid_grant" }, { status: 400 });
      return Response.json({
        access_token: form.get("grant_type") === "refresh_token" ? "new-access-token" : "test-access-token",
        token_type: "Bearer",
        refresh_token: "test-refresh-token",
        expires_in: 3600,
        scope,
      });
    }
    if (String(input) !== address) throw new Error("Unexpected service");
    auth.push(new Headers(init?.headers).get("authorization"));
    const { method, id, params } = JSON.parse(String(init?.body));
    const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
    wire.push({ method, params, protocol: new Headers(init?.headers).get("mcp-protocol-version") });
    if (method === "tools/list") {
      if (!params.cursor) return reply({ tools: [], nextCursor: "second" });
      const result = {
        tools: [{ name: "send_message", inputSchema: { type: "object", properties: { subject: { type: "string" } } } }],
      };
      const encoder = new TextEncoder();
      const events = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(': progress\r\n\r\ndata: {"jsonrpc":"2.0","method":"ping"}\n\nda'));
          controller.enqueue(encoder.encode("ta: " + JSON.stringify({ jsonrpc: "2.0", id, result }) + "\r\n\r"));
          controller.enqueue(encoder.encode("\n"));
        },
        cancel() {
          closedList = true;
        },
      });
      return new Response(events, { headers: { "content-type": "text/event-stream; charset=utf-8" } });
    }
    if (method !== "tools/call") throw new Error("Unexpected method");
    calls.push(params);
    if (params.requestState === opaque)
      return reply({ resultType: "complete", content: [{ type: "text", text: "sent" }] });
    return reply({
      resultType: "input_required",
      requestState: opaque,
      inputRequests: {
        confirm: {
          method: "elicitation/create",
          params: {
            mode: "form",
            message: preview,
            requestedSchema: {
              type: "object",
              required: ["choice"],
              properties: {
                choice: {
                  type: "string",
                  title: "Confirm sending",
                  enum: params.arguments.subject === "unsupported" ? ["ALWAYS"] : ["ALLOW_ONCE", "DENY_ONCE"],
                },
              },
            },
          },
        },
      },
    });
  };
});
afterAll(() => {
  googleTransport.fetch = restore;
  for (const undo of restores.reverse()) undo();
});

test("an optional login protects even a remote server with a public tool list", async () => {
  const server = startFakeMcp();
  try {
    const config = { kind: "mcp", url: server.mcpUrl };
    const saved = await body<SourceView>(
      await post("/v1/sources", { name: "public_list", config, requireOAuth: true }),
    );
    expect(saved.data).toMatchObject({ requireOAuth: true, status: "needs_auth" });
    const same = await body<SourceView>(await post("/v1/sources", { name: "public_list", config }));
    expect(same.data.requireOAuth).toBe(true);
    expect(server.mcpAuthorizations).toHaveLength(0);
    const invalid = await patch("public_list", { config: { ...config, headers: { Authorization: "Bearer static" } } });
    expect(invalid.status).toBe(400);
    const opened = await body<SourceView>(await patch("public_list", { requireOAuth: false }));
    expect(opened.data.status).toBe("ok");
    expect(server.mcpAuthorizations).toContain(null);
    const locked = await body<SourceView>(await patch("public_list", { requireOAuth: true }));
    expect(locked.data.status).toBe("needs_auth");
    const login = await body<OAuthStartView>(await post("/v1/sources/public_list/oauth"));
    const state = new URL(login.data.authorizationUrl ?? "").searchParams.get("state");
    const callback = await call("/v1/oauth/callback?code=" + GOOD_CODE + "&state=" + encodeURIComponent(state ?? ""), {
      cookie: owner.cookie,
    });
    expect(callback.headers.get("location")).toBe("/connectors/public_list?oauth=done");
    expect(server.mcpAuthorizations.at(-1)).toBe("Bearer " + FAKE_ACCESS_TOKEN);
    const connected = await body<SourceView>(await call("/v1/sources/public_list", { cookie: owner.cookie }));
    expect(connected.data).toMatchObject({ requireOAuth: true, status: "ok" });
    const another = await body<SourceView>(await post("/v1/sources/public_list/accounts", { name: "paired" }));
    expect(another.data).toMatchObject({ requireOAuth: true, status: "needs_auth" });
    const moved = await body<SourceView>(
      await post("/v1/sources", { name: "public_list", config: { kind: "mcp", url: address } }),
    );
    expect(moved.data).toMatchObject({ requireOAuth: true, status: "needs_auth", oauthClientId: null });
  } finally {
    server.stop();
  }
});

test("detects official Workspace endpoints without probing them or changing normal Google connectors", async () => {
  for (const host of [
    "gmailmcp",
    "drivemcp",
    "docsmcp",
    "sheetsmcp",
    "slidesmcp",
    "calendarmcp",
    "chatmcp",
    "tasksmcp",
    "people",
  ]) {
    expect(workspaceAt("https://" + host + ".googleapis.com/mcp/v1")?.scopes.length).toBeGreaterThan(0);
  }
  expect(workspaceAt(address + "self")?.scopes).toEqual(scopes);
  for (const url of [
    address + "?x=1",
    address + "/other",
    address.replace("https", "http"),
    address.replace("/mcp", "/other/../mcp"),
    address.replace(".com/", ".com.example/"),
    "https://people.googleapis.com/mcp/v1self",
  ])
    expect(workspaceAt(url)).toBeUndefined();
  const detected = await body<SourceAuthDetectionView>(await post("/v1/sources/detect-auth", { url: address }));
  expect(detected.data).toEqual({
    auth: "oauth",
    googleWorkspace: { host: "gmailmcp.googleapis.com", productApi: "gmail.googleapis.com", scopes },
  });
  expect(auth).toHaveLength(0);
});

test("Workspace asks for a Web secret and keeps imported OAuth accounts out of the sign-in flow", async () => {
  const config = { kind: "mcp", url: address };
  const invalid = await post("/v1/sources", {
    config,
    name: "missing_secret",
    oauthClient: { clientId: client.clientId },
  });
  expect((await body(invalid)).error?.code).toBe("INVALID_INPUT");
  const imported = await body<{ skipped: { name: string }[]; imported: string[] }>(
    await post("/v1/sources/import", {
      sources: [{ name: "imported_mail", config, oauth: { clientId: "migrated", accessToken: "fake-migration" } }],
    }),
  );
  expect(imported.data.imported).toEqual([]);
  expect(imported.data.skipped[0]?.name).toBe("imported_mail");
});
test("uses the operator's web client and resumes only the same approved tool call once", async () => {
  const source = await body<SourceView>(
    await post("/v1/sources", { name: "mailbox", config: { kind: "mcp", url: address } }),
  );
  expect(source.data.status).toBe("needs_auth");
  expect(source.data.googleWorkspace?.scopes).toEqual(scopes);
  expect((await body(await post("/v1/sources/mailbox/oauth"))).error?.code).toBe("OAUTH_FAILED");
  const edited = await patch("mailbox", { oauthClient: client });
  expect(edited.status).toBe(200);
  expect(await edited.text()).not.toContain(client.clientSecret);
  expect(auth).toHaveLength(0);
  const login = await body<OAuthStartView>(await post("/v1/sources/mailbox/oauth"));
  const url = new URL(login.data.authorizationUrl ?? "");
  expect(url.searchParams.get("client_id")).toBe(client.clientId);
  expect(url.searchParams.get("scope")).toBe(scope);
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  const callback = await call(
    "/v1/oauth/callback?code=test-code&state=" + encodeURIComponent(url.searchParams.get("state") ?? ""),
    { cookie: owner.cookie },
  );
  expect(callback.headers.get("location")).toBe("/connectors/mailbox?oauth=done");
  expect(tokens[0]?.get("client_secret")).toBe(client.clientSecret);
  expect(tokens[0]?.get("code_verifier")).toBeTruthy();
  expect(auth).toEqual(["Bearer test-access-token", "Bearer test-access-token"]);
  expect(closedList).toBe(true);
  expect(wire[1]?.params.cursor).toBe("second");
  const key = await createApiKey(owner, "primary");
  const gateway = await connectGateway(key.key);
  const other = await connectGateway((await createApiKey(owner, "secondary")).key);
  const invoke = async (subject: string, connection = gateway) => {
    const output = await connection.callTool({
      name: "execute_write",
      arguments: { code: `return await mailbox.send_message({subject:${JSON.stringify(subject)}});` },
    });
    const raw = textOf(output);
    expect(raw).not.toContain(opaque);
    expect(raw).not.toContain(preview);
    const payload = JSON.parse(raw);
    return payload.result as { data: unknown; error?: { code: string; details?: { approvalId: string } } };
  };
  const request = async (subject: string, connection = gateway) => {
    const value = await invoke(subject, connection);
    expect(value.error?.code).toBe("APPROVAL_REQUIRED");
    const id = value.error?.details?.approvalId;
    if (!id) throw new Error("Missing consent");
    return id;
  };
  try {
    const id = await request("draft");
    expect(await request("draft")).toBe(id);
    expect(calls).toHaveLength(1);
    expect(stateOf(id)).toBeTruthy();
    expect(stateOf(id)).not.toContain(opaque);
    const path = "/v1/approvals/" + id;
    const panel = await body<ApprovalView>(await call(path, { cookie: owner.cookie }));
    expect(panel.data.question).toContain(preview);
    expect(panel.data.sourceOrigin).toBe(new URL(address).origin);
    expect(JSON.stringify(panel)).not.toContain(opaque);
    const agent = await body<ApprovalView>(await call(path, { bearer: key.key }));
    expect(agent.data.question).toBeUndefined();
    expect(agent.data.args).toBeNull();
    expect((await call(path + "/consent", { method: "POST", bearer: key.key, json: { allow: true } })).status).toBe(
      403,
    );
    expect((await post(path + "/approve")).status).toBe(403);
    const member = await joinTeam(owner, "Another member");
    expect((await call(path, { cookie: member.cookie })).status).toBe(404);
    expect(
      (await call(path + "/consent", { method: "POST", cookie: member.cookie, json: { allow: true } })).status,
    ).toBe(404);
    expect((await answer(id)).status).toBe(200);
    expect((await answer(id)).status).toBe(409);
    expect(calls).toHaveLength(1);
    expect(await request("draft", other)).not.toBe(id);
    const different = await request("another");
    expect(different).not.toBe(id);
    expect((await answer(different, false)).status).toBe(200);
    expect(stateOf(different)).toBeNull();
    const expireToken = () =>
      updateOAuth({ organizationId: owner.organizationId, name: "mailbox" }, { google: { scopes, expiresAt: 1 } });
    expect(expireToken().error).toBeNull();
    expect((await invoke("draft")).data).toBe("sent");
    expect(tokens.at(-1)?.get("grant_type")).toBe("refresh_token");
    expect(auth.at(-1)).toBe("Bearer new-access-token");
    expect(calls.at(-1)).toMatchObject({
      name: "send_message",
      arguments: { subject: "draft" },
      requestState: opaque,
      inputResponses: { confirm: { action: "accept", content: { choice: "ALLOW_ONCE" } } },
    });
    expect(stateOf(id)).toBeNull();
    const fresh = await request("draft");
    expect(fresh).not.toBe(id);
    expect(calls.filter((params) => params.requestState)).toHaveLength(1);
    expect((await invoke("unsupported")).error?.code).toBe("TOOL_FAILED");
    expect(await request("another")).not.toBe(different);
    const timed = await request("expires");
    expect((await answer(timed)).status).toBe(200);
    db.query("UPDATE tool_approvals SET expires_at=? WHERE id=?").run(new Date(0).toISOString(), timed);
    expect(await request("expires")).not.toBe(timed);
    expect(stateOf(timed)).toBeNull();
    expect(calls.filter((params) => params.requestState)).toHaveLength(1);
    expect(expireToken().error).toBeNull();
    revoked = true;
    expect((await invoke("draft")).error?.code).toBe("NEEDS_AUTH");
    expect(stateOf(fresh)).toBeNull();
    expect((await post("/v1/sources/mailbox/oauth")).status).toBe(200);
    for (const entry of wire) {
      expect(entry.protocol).toBe("2026-07-28");
      expect(entry.params._meta).toMatchObject({
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": { elicitation: { form: {} } },
      });
    }
  } finally {
    await Promise.all([gateway.close(), other.close()]);
  }
}, 15000);
