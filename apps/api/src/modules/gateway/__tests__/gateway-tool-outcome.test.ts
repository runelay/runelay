import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import {
  connectGateway,
  openApiSpec,
  startMcpUpstream,
  startOpenApiUpstream,
  textOf,
} from "../../../../test/gateway-helpers";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { changeRole, joinTeam, memberIdOf } from "../../../../test/team-helpers";

type ToolOutcome = { succeeded: number; errors: Record<string, number> };

type ExecutePayload = { result: unknown; logs: string[]; toolOutcome?: ToolOutcome };

const mcpUpstream = startMcpUpstream();
const openApiUpstream = startOpenApiUpstream();
const newHold = () => ({ count: 0, arrived: Promise.withResolvers<void>(), status: Promise.withResolvers<number>() });
let holds = new Map<string, ReturnType<typeof newHold>>();
const holdOf = (id: string) => {
  const hold = holds.get(id) ?? newHold();
  holds.set(id, hold);
  return hold;
};
const heldUpstream = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: async (request) => {
    const hold = holdOf(new URL(request.url).pathname.split("/").at(-1) ?? "");
    hold.count++;
    hold.arrived.resolve();
    return Response.json({ held: true }, { status: await hold.status.promise });
  },
});
const HELD_SPEC = {
  openapi: "3.0.0",
  paths: {
    "/held/{id}": {
      get: {
        operationId: "held",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      },
    },
  },
};
const previousAllowPrivate = env.RUNELAY_ALLOW_PRIVATE_URLS;
const previousEnableExecute = env.RUNELAY_ENABLE_EXECUTE;

let owner: TestAccount;
let ownerKeyId: string;
let gateway: Client;
let viewerGateway: Client;
let strangerGateway: Client;

const run = async (
  code: string,
  {
    tool = "execute_write",
    client = gateway,
    ...flags
  }: { tool?: string; client?: Client; failOnToolError?: boolean } = {},
) => {
  const result = await client.callTool({ name: tool, arguments: { code, ...flags } });
  return { isError: result.isError === true, payload: JSON.parse(textOf(result)) as ExecutePayload };
};

const createSources = async (account: TestAccount) => {
  const configs = {
    shop: { kind: "openapi", spec: JSON.stringify(openApiSpec()), baseUrl: openApiUpstream.url("") },
    remote: { kind: "mcp", url: mcpUpstream.url("/mcp") },
    gate: { kind: "openapi", spec: JSON.stringify(HELD_SPEC), baseUrl: `http://127.0.0.1:${heldUpstream.port}` },
  };
  for (const [name, config] of Object.entries(configs)) {
    const response = await call("/v1/sources", { method: "POST", cookie: account.cookie, json: { name, config } });
    expect(response.status).toBe(201);
  }
};

test("a disconnected request stops waiting without dispatching the tool twice", async () => {
  const hold = holdOf("disconnected");
  const controller = new AbortController();
  const response = call("/v1/mcp", {
    method: "POST",
    cookie: owner.cookie,
    headers: { accept: "application/json, text/event-stream" },
    signal: controller.signal,
    json: {
      jsonrpc: "2.0",
      id: "disconnect",
      method: "tools/call",
      params: { name: "execute", arguments: { code: 'return await gate.held({id:"disconnected"});' } },
    },
  });
  await hold.arrived.promise;
  controller.abort();
  hold.status.resolve(200);
  const result = await response;
  await result.body?.cancel();
  expect(hold.count).toBe(1);
});
test("the MCP route switches to heartbeats for a slow call and sends one final result", async () => {
  const id = "stream";
  const hold = holdOf(id);
  const response = call("/v1/mcp", {
    method: "POST",
    cookie: owner.cookie,
    headers: { accept: "application/json, text/event-stream" },
    json: {
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "execute", arguments: { code: 'return (await gate.held({id:"stream"})).data;' } },
    },
  });
  try {
    const result = await response;
    expect(result.headers.get("content-type")).toContain("text/event-stream");
    expect(hold.count).toBe(1);
    const reading = result.text();
    hold.status.resolve(200);
    const events = await reading;
    expect(events).toStartWith(": keep-alive");
    const messages = events.split("\n").filter((line) => line.startsWith("data: "));
    expect(messages).toHaveLength(1);
    const message = JSON.parse(messages[0]?.slice(6) ?? "null");
    expect(message.id).toBe(id);
    expect(JSON.parse(textOf(message.result))).toMatchObject({ result: { held: true } });
    expect(hold.count).toBe(1);
  } finally {
    hold.status.resolve(200);
  }
}, 15000);

const createPolicy = async (name: string, action: "deny" | "approve", kind: string) => {
  const response = await call("/v1/policies", {
    method: "POST",
    cookie: owner.cookie,
    json: { name, source: "remote", tool: "echo", action, conditions: [{ path: "kind", op: "eq", value: kind }] },
  });
  expect(response.status).toBe(201);
};

const callRows = (tool: string) =>
  db
    .query<{ ok: number }, [string, string]>("SELECT ok FROM tool_calls WHERE organization_id = ? AND tool = ?")
    .all(owner.organizationId, tool);

beforeAll(async () => {
  env.RUNELAY_ALLOW_PRIVATE_URLS = true;
  env.RUNELAY_ENABLE_EXECUTE = true;
  owner = await signUp("Outcome Owner");
  await createSources(owner);
  await createPolicy("Blocked echo", "deny", "blocked");
  await createPolicy("Reviewed echo", "approve", "review");
  const ownerKey = await createApiKey(owner, "outcome");
  ownerKeyId = ownerKey.id;
  gateway = await connectGateway(ownerKey.key);
  const viewer = await joinTeam(owner, "Outcome Viewer");
  const viewerKey = await createApiKey(viewer, "outcome-viewer");
  expect((await changeRole(owner, await memberIdOf(owner, viewer), "viewer")).status).toBe(200);
  viewerGateway = await connectGateway(viewerKey.key);
  const stranger = await signUp("Outcome Stranger");
  await createSources(stranger);
  strangerGateway = await connectGateway((await createApiKey(stranger, "outcome-stranger")).key);
});

afterAll(async () => {
  await Promise.all([gateway.close(), viewerGateway.close(), strangerGateway.close()]);
  env.RUNELAY_ALLOW_PRIVATE_URLS = previousAllowPrivate;
  env.RUNELAY_ENABLE_EXECUTE = previousEnableExecute;
  mcpUpstream.server.stop(true);
  openApiUpstream.server.stop(true);
  heldUpstream.stop(true);
});

describe("failOnToolError input", () => {
  test("both execute tools take it as an optional boolean described in English", async () => {
    const { tools } = await gateway.listTools();
    for (const name of ["execute", "execute_write"]) {
      const tool = tools.find((candidate) => candidate.name === name);
      const flag = tool?.inputSchema.properties?.failOnToolError as { type: string; description: string };
      expect(tool?.inputSchema.required ?? []).toEqual([]);
      expect(tool?.inputSchema.properties).toHaveProperty("script");
      expect(tool?.inputSchema.properties).toHaveProperty("input");
      expect(flag.type).toBe("boolean");
      expect(flag.description).toContain("connected accounts");
      expect(flag.description).toContain("partial success");
      expect(tool?.description).toContain("toolOutcome { succeeded, errors }");
    }
  });

  test("rejects a value that is not a boolean", async () => {
    const result = await gateway.callTool({
      name: "execute",
      arguments: { code: "return 1;", failOnToolError: "yes" },
    });
    expect(result.isError).toBe(true);
  });
});

describe("default mode", () => {
  test("a run whose connector calls all work keeps the clean payload", async () => {
    const { isError, payload } = await run(`console.log("ran"); return (await remote.echo({ n: 1 })).data;`);
    expect(isError).toBe(false);
    expect(payload).toEqual({ result: { n: 1 }, logs: ["ran"] });
  });

  test("an upstream failure the code handled stays out of the payload", async () => {
    const { isError, payload } = await run(
      `const [failed, broken] = await Promise.all([remote.failing(), shop.failJson()]);
       return [failed.error.code, broken.error.code];`,
    );
    expect(isError).toBe(false);
    expect(payload).toEqual({ result: ["TOOL_FAILED", "TOOL_FAILED"], logs: [] });
  });

  test("a policy denial the code hid is reported, once in the activity and without the arguments", async () => {
    const before = callRows("echo").length;
    const { isError, payload } = await run(`await remote.echo({ kind: "blocked", token: "s3cret" }); return "fine";`);
    expect(isError).toBe(false);
    expect(payload).toEqual({ result: "fine", logs: [], toolOutcome: { succeeded: 0, errors: { FORBIDDEN: 1 } } });
    expect(JSON.stringify(payload.toolOutcome)).not.toContain("s3cret");
    expect(callRows("echo").slice(before)).toEqual([{ ok: 0 }]);
  });

  test("a write refused by plain execute is recorded once for its caller and never reaches the connector", async () => {
    const before = callRows("echo").length;
    const upstreamRequests = mcpUpstream.seenHeaders.length;
    const { isError, payload } = await run(
      `const refused = await remote.echo({ n: 1 });
       remote.echo({ n: 2 });
       const read = await shop.getItem({ id: "kept" });
       return [refused.error.code, read.data.path];`,
      { tool: "execute" },
    );
    expect(isError).toBe(false);
    expect(payload).toEqual({
      result: ["FORBIDDEN", "/items/kept"],
      logs: [],
      toolOutcome: { succeeded: 1, errors: { FORBIDDEN: 2 } },
    });
    const recorded = db
      .query<{ ok: number; apiKeyId: string | null; callerUserId: string | null; errorCode: string | null }, [string]>(
        `SELECT ok, api_key_id AS apiKeyId, caller_user_id AS callerUserId, error_code AS errorCode FROM tool_calls
         WHERE organization_id = ? AND source = 'remote' AND tool = 'echo' ORDER BY id`,
      )
      .all(owner.organizationId)
      .slice(before);
    const refusal = { ok: 0, apiKeyId: ownerKeyId, callerUserId: owner.userId, errorCode: "FORBIDDEN" };
    expect(recorded).toEqual([refusal, refusal]);
    expect(mcpUpstream.seenHeaders).toHaveLength(upstreamRequests);
  });

  test("a role without permission to write is reported", async () => {
    const { isError, payload } = await run(
      `const read = await shop.getItem({ id: "a" }); await remote.echo({ n: 1 }); return read.data.path;`,
      { client: viewerGateway },
    );
    expect(isError).toBe(false);
    expect(payload).toEqual({
      result: "/items/a",
      logs: [],
      toolOutcome: { succeeded: 1, errors: { FORBIDDEN: 1 } },
    });
  });

  test("a pending approval is reported until someone approves the same call", async () => {
    const code = `const { error } = await remote.echo({ kind: "review", n: 7 }); return error?.details?.approvalId ?? "ran";`;
    const blocked = await run(code);
    expect(blocked.isError).toBe(false);
    expect(blocked.payload.toolOutcome).toEqual({ succeeded: 0, errors: { APPROVAL_REQUIRED: 1 } });
    const approved = await call(`/v1/approvals/${blocked.payload.result}/approve`, {
      method: "POST",
      cookie: owner.cookie,
      json: {},
    });
    expect(approved.status).toBe(200);
    expect((await run(code)).payload).toEqual({ result: "ran", logs: [] });
  });

  test("a mixed batch lists only the refusals and counts no runelay or codemode helper", async () => {
    const { isError, payload } = await run(
      `const settled = await Promise.all([
         remote.echo({ n: 1 }),
         shop.getItem({ id: "b" }),
         remote.echo({ kind: "blocked" }),
         remote.failing(),
         remote.nope(),
         runelay.read_memory({ slug: "missing-memory" }),
         runelay.list_connections(),
         codemode.describe({ path: "ghost.tool" }),
       ]);
       console.log("batch");
       return settled.map(({ error }) => error?.code ?? null);`,
    );
    expect(isError).toBe(false);
    expect(payload).toEqual({
      result: [null, null, "FORBIDDEN", "TOOL_FAILED", "TOOL_NOT_FOUND", "MEMORY_NOT_FOUND", null, "TOOL_NOT_FOUND"],
      logs: ["batch"],
      toolOutcome: { succeeded: 2, errors: { FORBIDDEN: 1 } },
    });
  });
});

describe("failOnToolError: true", () => {
  test("a run whose connector calls all work is not an error and keeps the clean payload", async () => {
    const { isError, payload } = await run(
      `await runelay.read_memory({ slug: "missing-memory" }); return (await remote.echo({ n: 2 })).data;`,
      { failOnToolError: true },
    );
    expect(isError).toBe(false);
    expect(payload).toEqual({ result: { n: 2 }, logs: [] });
  });

  test("a mixed batch is an error that keeps result and logs and counts every connector error", async () => {
    const { isError, payload } = await run(
      `const settled = await Promise.all([
         remote.echo({ n: 1 }),
         shop.getItem({ id: "c" }),
         remote.echo({ kind: "blocked" }),
         remote.echo({ kind: "review", n: 8 }),
         remote.failing(),
         shop.failJson(),
         remote.nope(),
         remote.echo("not an object"),
         runelay.read_memory({ slug: "missing-memory" }),
       ]);
       console.log("batch");
       return settled.filter(({ error }) => !error).map(({ data }) => data.n ?? data.path);`,
      { failOnToolError: true },
    );
    expect(isError).toBe(true);
    expect(payload).toEqual({
      result: [1, "/items/c"],
      logs: ["batch"],
      toolOutcome: {
        succeeded: 2,
        errors: { FORBIDDEN: 1, APPROVAL_REQUIRED: 1, TOOL_FAILED: 2, TOOL_NOT_FOUND: 1, INVALID_INPUT: 1 },
      },
    });
  });

  test("a handled upstream failure alone is an error", async () => {
    const { isError, payload } = await run(`await remote.failing(); return "handled";`, { failOnToolError: true });
    expect(isError).toBe(true);
    expect(payload).toEqual({ result: "handled", logs: [], toolOutcome: { succeeded: 0, errors: { TOOL_FAILED: 1 } } });
  });

  test("a refusal in plain execute and a missing permission are errors", async () => {
    const code = `await remote.echo({ n: 1 }); return "kept";`;
    const expected = { result: "kept", logs: [], toolOutcome: { succeeded: 0, errors: { FORBIDDEN: 1 } } };
    const plain = await run(code, { tool: "execute", failOnToolError: true });
    expect(plain).toEqual({ isError: true, payload: expected });
    const viewer = await run(code, { client: viewerGateway, failOnToolError: true });
    expect(viewer).toEqual({ isError: true, payload: expected });
  });

  test("a failure of the code itself stays a sandbox error", async () => {
    for (const failOnToolError of [true, false]) {
      const result = await gateway.callTool({
        name: "execute_write",
        arguments: { code: `await remote.echo({ kind: "blocked" }); throw new Error("boom");`, failOnToolError },
      });
      expect(result.isError).toBe(true);
      expect(JSON.parse(textOf(result))).toEqual({
        error: expect.objectContaining({ code: "EXECUTE_FAILED", message: "Error: boom" }),
      });
    }
  });
});

describe("isolation between runs", () => {
  test("concurrent runs of one key, of another role and of another organization keep their own counts", async () => {
    const slow = `await runelay.list_folders(); await codemode.describe({ path: "runelay.read_memory" });`;
    const [refused, clean, strict, viewer, stranger] = await Promise.all([
      run(`${slow} await remote.echo({ kind: "blocked" }); await remote.echo({ kind: "blocked" }); return "a";`),
      run(`${slow} await remote.echo({ n: 1 }); return "b";`),
      run(`await remote.failing(); ${slow} await remote.echo({ n: 1 }); return "c";`, { failOnToolError: true }),
      run(`await remote.echo({ n: 1 }); ${slow} return "d";`, { client: viewerGateway }),
      run(`${slow} await remote.echo({ kind: "blocked" }); await remote.failing(); return "e";`, {
        client: strangerGateway,
      }),
    ]);
    expect(refused).toEqual({
      isError: false,
      payload: { result: "a", logs: [], toolOutcome: { succeeded: 0, errors: { FORBIDDEN: 2 } } },
    });
    expect(clean).toEqual({ isError: false, payload: { result: "b", logs: [] } });
    expect(strict).toEqual({
      isError: true,
      payload: { result: "c", logs: [], toolOutcome: { succeeded: 1, errors: { TOOL_FAILED: 1 } } },
    });
    expect(viewer).toEqual({
      isError: false,
      payload: { result: "d", logs: [], toolOutcome: { succeeded: 0, errors: { FORBIDDEN: 1 } } },
    });
    expect(stranger).toEqual({ isError: false, payload: { result: "e", logs: [] } });
  });

  test("a run after a refused one starts from zero", async () => {
    await run(`await remote.echo({ kind: "blocked" }); return null;`, { failOnToolError: true });
    const { isError, payload } = await run(`return (await remote.echo({ n: 3 })).data.n;`, { failOnToolError: true });
    expect(isError).toBe(false);
    expect(payload).toEqual({ result: 3, logs: [] });
  });
});

describe("connector calls the code did not await", () => {
  const pendingRun = (code: string, flags: { failOnToolError?: boolean } = {}) => {
    holds = new Map();
    let answered = false;
    const output = run(code, { tool: "execute", ...flags }).finally(() => {
      answered = true;
    });
    return { output, answered: () => answered };
  };

  const arrive = async (pending: { answered: () => boolean }, ...ids: string[]) => {
    await Promise.all(ids.map((id) => holdOf(id).arrived.promise));
    await Bun.sleep(40);
    expect(pending.answered()).toBe(false);
  };

  test("strict: a call that fails after the code returned is an error", async () => {
    const pending = pendingRun(`gate.held({ id: "a" }); return "early";`, { failOnToolError: true });
    await arrive(pending, "a");
    holdOf("a").status.resolve(500);
    expect(await pending.output).toEqual({
      isError: true,
      payload: { result: "early", logs: [], toolOutcome: { succeeded: 0, errors: { TOOL_FAILED: 1 } } },
    });
  });

  test("strict: a call that works after the code returned keeps the clean payload", async () => {
    const pending = pendingRun(`gate.held({ id: "a" }); return "early";`, { failOnToolError: true });
    await arrive(pending, "a");
    holdOf("a").status.resolve(200);
    expect(await pending.output).toEqual({ isError: false, payload: { result: "early", logs: [] } });
  });

  test("strict: awaited and unawaited calls of one batch are all counted", async () => {
    const pending = pendingRun(
      `gate.held({ id: "late-ok" });
       gate.held({ id: "late-failed" });
       remote.echo({ n: 1 });
       const read = await shop.getItem({ id: "d" });
       const broken = await shop.failJson();
       runelay.list_folders();
       console.log("mixed");
       return [read.data.path, broken.error.code];`,
      { failOnToolError: true },
    );
    await arrive(pending, "late-ok", "late-failed");
    holdOf("late-failed").status.resolve(503);
    holdOf("late-ok").status.resolve(200);
    expect(await pending.output).toEqual({
      isError: true,
      payload: {
        result: ["/items/d", "TOOL_FAILED"],
        logs: ["mixed"],
        toolOutcome: { succeeded: 2, errors: { TOOL_FAILED: 2, FORBIDDEN: 1 } },
      },
    });
  });

  test("default: an unawaited refusal is reported and an unawaited upstream failure is not", async () => {
    const refused = await run(`remote.echo({ kind: "blocked" }); remote.failing(); return "sent";`);
    expect(refused).toEqual({
      isError: false,
      payload: { result: "sent", logs: [], toolOutcome: { succeeded: 0, errors: { FORBIDDEN: 1 } } },
    });
    const pending = pendingRun(`gate.held({ id: "a" }); return "early";`);
    await arrive(pending, "a");
    holdOf("a").status.resolve(500);
    expect(await pending.output).toEqual({ isError: false, payload: { result: "early", logs: [] } });
  });

  test("a failure of the code does not wait for the call it left open", async () => {
    holds = new Map();
    const result = await gateway.callTool({
      name: "execute",
      arguments: { code: `gate.held({ id: "a" }); throw new Error("boom");`, failOnToolError: true },
    });
    expect(result.isError).toBe(true);
    expect(JSON.parse(textOf(result))).toMatchObject({ error: { code: "EXECUTE_FAILED" } });
    holdOf("a").status.resolve(200);
  });
});
