import { afterEach, beforeEach, expect, test } from "bun:test";
import { openWorkspace } from "@/modules/connectors/clients/workspace.client";
import { completeGoogleLogin, getGoogleAccessToken } from "@/modules/google/services/google-auth.service";
import { googleTransport } from "@/modules/google/utils/google-fetch";
import { askConsent } from "@/modules/policies/services/service-consent";
import { findSource, updateOAuth, upsertSource } from "@/modules/sources/repositories/source.repository";

const key = { organizationId: "workspace-client-org", name: "agenda" };
const config = { kind: "mcp" as const, url: "https://calendarmcp.googleapis.com/mcp/v1", headers: {} };
const context = { viewerId: "requester", apiKeyId: null };
const web = { clientId: "test-web", clientSecret: "client-fixture" };
const grant = "grant-for-calendar";
const original = googleTransport.fetch;
const connect = () => openWorkspace(key, config, grant);
const respond = (result: unknown) => {
  googleTransport.fetch = async (_, init) => {
    const { id } = JSON.parse(String(init?.body));
    return Response.json({ jsonrpc: "2.0", id, result });
  };
};
beforeEach(() => {
  expect(upsertSource(key.organizationId, { name: key.name, config }).error).toBeNull();
  expect(
    updateOAuth(key, {
      workspaceGrant: grant,
      customClient: web,
      google: { scopes: [] },
      tokens: { access_token: "test-access", token_type: "Bearer", refresh_token: "test-refresh" },
    }).error,
  ).toBeNull();
});
afterEach(() => {
  googleTransport.fetch = original;
});

test("rejects incomplete discovery, broken cursors and responses from the wrong request", async () => {
  for (const [status, code] of [
    [401, "NEEDS_AUTH"],
    [403, "FORBIDDEN"],
    [503, "TOOL_FAILED"],
  ] as const) {
    googleTransport.fetch = async () => new Response("Service error", { status });
    expect((await connect()).error?.code).toBe(code);
  }
  for (const invalid of [null, {}, { tools: [{ name: "no_schema" }] }, { tools: [], nextCursor: "same" }]) {
    respond(invalid);
    expect((await connect()).error?.code).toBe("TOOL_FAILED");
  }
  googleTransport.fetch = async () =>
    new Response('data: {"jsonrpc":"2.0","id":"unrelated","result":{"tools":[]}}\n\n', {
      headers: { "content-type": "text/event-stream" },
    });
  expect((await connect()).error?.code).toBe("TOOL_FAILED");
});

test("preserves tool result types and accepts only a single unambiguous one-time prompt", async () => {
  respond({ tools: [{ name: "agenda", annotations: { readOnlyHint: true }, inputSchema: { type: "object" } }] });
  const method = (await connect()).data?.tools[0];
  if (!method) throw new Error("Missing tool");
  expect(method.readOnly).toBeTrue();
  expect((await method.call({})).error?.code).toBe("FORBIDDEN");
  const run = (result: unknown) => {
    respond(result);
    return method.call({}, context);
  };
  const content = [
    { type: "text", text: "Page one" },
    { type: "text", text: "Page two" },
  ];
  expect((await run({ content })).data).toEqual(content);
  expect((await run({ content: [{ type: "text", text: '{"items":[1]}' }] })).data).toEqual({ items: [1] });
  expect((await run({ structuredContent: { items: [2] } })).data).toEqual({ items: [2] });
  const input = { resultType: "input_required", requestState: "pending" };
  const prompt = (params: unknown) => ({ ...input, inputRequests: { one: { method: "elicitation/create", params } } });
  for (const result of [
    { isError: true },
    { resultType: "unknown", content },
    { requestState: "opaque", content },
    input,
    { ...input, inputRequests: {} },
    prompt({ mode: "url" }),
    prompt({ mode: "form", requestedSchema: { type: "object", properties: {}, required: [] } }),
    prompt({
      mode: "form",
      requestedSchema: {
        type: "object",
        properties: { confirmation: { type: "boolean" } },
        required: ["confirmation"],
      },
    }),
  ]) {
    expect((await run(result)).error?.code).toBe("TOOL_FAILED");
  }
});

test("a replaced grant cannot store a late question, exchange or refresh", async () => {
  const call = {
    ...context,
    organizationId: key.organizationId,
    source: key.name,
    tool: "invite",
    url: config.url,
    grant: "previous",
    args: {},
  };
  const result = askConsent(call, "Add guest?", { requestState: "old", inputResponses: {} });
  expect(result.error?.code).toBe("NEEDS_AUTH");
  updateOAuth(key, { verifier: "old" });
  googleTransport.fetch = async () => {
    updateOAuth(key, { verifier: "different", workspaceGrant: "different" });
    return Response.json({ access_token: "outdated", expires_in: 3600 });
  };
  expect((await completeGoogleLogin(key, "early")).error?.code).toBe("OAUTH_FAILED");
  updateOAuth(key, { workspaceGrant: grant, google: { scopes: [], expiresAt: 1 } });
  expect((await getGoogleAccessToken(key)).error?.code).toBe("NEEDS_AUTH");
  expect(findSource(key).data?.oauth.tokens?.access_token).toBe("test-access");
});
