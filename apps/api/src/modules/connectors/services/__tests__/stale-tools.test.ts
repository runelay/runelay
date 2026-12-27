import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from "bun:test";
import { fail, ok, type Result } from "@runelay/shared";
import * as mcpClient from "@/modules/connectors/clients/mcp.client";
import { connectSource, disconnectSource, findTool } from "@/modules/connectors/services/connection.service";
import type { Connection, JsonSchema } from "@/modules/connectors/types/connector.types";
import { runCode } from "@/modules/gateway/services/execute.service";
import { upsertSource } from "@/modules/sources/repositories/source.repository";
import { createAccount } from "../../../../../test/account-helpers";

const STALE =
  "Tool definitions have changed since your session started. Please ask the user to restart the MCP client or refresh the MCP connector in Settings to get the updated tools.";
const SCHEMA: JsonSchema = { type: "object", properties: { id: { type: "string" } } };

type Session = { schema?: JsonSchema; names?: string[]; closeFails?: boolean; answer: () => Promise<Result<unknown>> };

const stale = async () => fail("TOOL_FAILED", STALE);
const fresh = async () => ok("fresh");

let organizationId: string;
let userId: string;
let sessions: Session[] = [];
let opened = 0;
let calls: string[] = [];
let closed: number[] = [];

const connect = spyOn(mcpClient, "connectMcpRemote").mockImplementation(async () => {
  const session = sessions[Math.min(opened, sessions.length - 1)] as Session;
  const index = opened++;
  const connection: Connection = {
    tools: (session.names ?? ["read"]).map((name) => ({
      name,
      source: "ads",
      description: "",
      inputSchema: session.schema ?? SCHEMA,
      call: async () => {
        calls.push(`${index}:${name}`);
        return session.answer();
      },
    })),
    close: async () => {
      closed.push(index);
      if (session.closeFails) throw new Error("close failed");
    },
  };
  return ok(connection);
});

const key = () => ({ organizationId, name: "ads" });

const readTool = async () => {
  const tool = await findTool(organizationId, "ads.read");
  if (tool.error) throw new Error(tool.error.message);
  return tool.data;
};

beforeAll(async () => {
  ({ organizationId, userId } = await createAccount("Stale tools"));
  upsertSource(organizationId, { name: "ads", config: { kind: "mcp", url: "http://127.0.0.1:1", headers: {} } });
});

beforeEach(async () => {
  await disconnectSource(key());
  opened = 0;
  calls = [];
  closed = [];
});

afterAll(async () => {
  await disconnectSource(key());
  connect.mockRestore();
});

test("opens a new session and repeats a call refused for stale tools", async () => {
  sessions = [{ answer: stale }, { answer: fresh }];
  const tool = await readTool();
  expect(await tool.call({ id: "1" })).toEqual(ok("fresh"));
  expect(await tool.call({ id: "2" })).toEqual(ok("fresh"));
  expect(calls).toEqual(["0:read", "1:read", "1:read"]);
  expect(closed).toEqual([0]);
});

test("keeps the retried answer when closing the old session fails", async () => {
  sessions = [{ answer: stale, closeFails: true }, { answer: fresh }];
  expect(await (await readTool()).call({})).toEqual(ok("fresh"));
  await Bun.sleep(0);
  expect(closed).toEqual([0]);
});

test("does not repeat the call when the tool input changed", async () => {
  sessions = [{ answer: stale }, { answer: fresh, schema: { type: "object" } }];
  const result = await (await readTool()).call({ id: "1" });
  expect(result.error?.message).toContain("codemode.describe");
  expect(calls).toEqual(["0:read"]);
  expect((await readTool()).inputSchema).toEqual({ type: "object" });
});

test("reports a tool that the new definitions dropped", async () => {
  sessions = [{ answer: stale }, { answer: fresh, names: ["other"] }];
  const result = await (await readTool()).call({});
  expect(result.error?.code).toBe("TOOL_NOT_FOUND");
  expect(calls).toEqual(["0:read"]);
});

test("repeats only once when the server keeps reporting stale tools", async () => {
  sessions = [{ answer: stale }];
  const result = await (await readTool()).call({});
  expect(result.error?.message).toBe(STALE);
  expect(calls).toEqual(["0:read", "1:read"]);
});

test("parallel calls share one new session and the old one closes after all of them answer", async () => {
  const slow = Promise.withResolvers<Result<unknown>>();
  let first = true;
  sessions = [
    {
      answer: () => {
        if (!first) return stale();
        first = false;
        return slow.promise;
      },
    },
    { answer: fresh },
  ];
  const tool = await readTool();
  const pending = tool.call({});
  const others = await Promise.all([tool.call({}), tool.call({})]);
  expect(others).toEqual([ok("fresh"), ok("fresh")]);
  expect(closed).toEqual([]);
  slow.resolve(ok("late"));
  expect(await pending).toEqual(ok("late"));
  await Bun.sleep(0);
  expect(closed).toEqual([0]);
  expect(opened).toBe(2);
});

test("repeats a call refused with a JSON-RPC error", async () => {
  sessions = [{ answer: async () => fail("TOOL_FAILED", `MCP error -32600: ${STALE}`) }, { answer: fresh }];
  expect(await (await readTool()).call({})).toEqual(ok("fresh"));
  expect(calls).toEqual(["0:read", "1:read"]);
});

test("does not repeat a call whose error only quotes the refusal", async () => {
  sessions = [{ answer: async () => fail("TOOL_FAILED", `Job queued. Downstream said: ${STALE}`) }, { answer: fresh }];
  const result = await (await readTool()).call({});
  expect(result.error?.message).toContain("Job queued");
  expect(calls).toEqual(["0:read"]);
});

test("does not send a retained tool to a reconfigured source", async () => {
  sessions = [{ answer: stale }, { answer: fresh }];
  const tool = await readTool();
  await tool.call({});
  await connectSource(key());
  const result = await tool.call({});
  expect(result.error?.message).toContain("reconfigurada");
  expect(calls).toEqual(["0:read", "1:read"]);
});

test("gives each later call of a retained tool its own retry", async () => {
  let replaced = false;
  sessions = [{ answer: stale }, { answer: async () => (replaced ? stale() : fresh()) }, { answer: fresh }];
  const tool = await readTool();
  expect(await tool.call({})).toEqual(ok("fresh"));
  replaced = true;
  expect(await tool.call({})).toEqual(ok("fresh"));
  expect(calls).toEqual(["0:read", "1:read", "1:read", "2:read"]);
});

test("describes the new definition later in the same execution", async () => {
  sessions = [
    { answer: stale },
    { answer: fresh, schema: { type: "object", properties: { newField: { type: "string" } } } },
  ];
  const code = `await codemode.describe({ path: "ads.read" });
    await ads.read({ id: "1" });
    return (await codemode.describe({ path: "ads.read" })).data;`;
  const output = await runCode({ organizationId, viewerId: userId, apiKeyId: null }, code, { allowWrites: true });
  expect(JSON.stringify(output.data?.result)).toContain("newField");
});
