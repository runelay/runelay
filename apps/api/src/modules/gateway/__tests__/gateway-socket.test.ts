import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { app } from "@/app";
import { env } from "@/config/env";
import { MCP_BATCH_LIMIT } from "@/modules/gateway/constants/sandbox.constants";
import { createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { createItem } from "../../../../test/vault-helpers";

type RpcResponse = {
  result?: { tools?: unknown[]; content?: { text: string }[] };
  error?: { code: number | string; message: string };
};

describe("the gateway behind a real socket", () => {
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: app.fetch });
  let account: TestAccount;
  let key: { id: string; key: string };

  beforeAll(async () => {
    account = await signUp("Socket Owner");
    key = await createApiKey(account, "socket-agent");
  });

  afterAll(() => {
    server.stop(true);
  });

  const post = async (payload: string, chunked = false) => {
    const response = await fetch(`http://127.0.0.1:${server.port}/v1/mcp`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key.key}`,
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      body: chunked ? new Blob([payload]).stream() : payload,
    });
    return { status: response.status, body: (await response.json()) as RpcResponse };
  };

  const listTools = (padding = 0) =>
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { pad: "x".repeat(padding) } } });

  test("answers small and large bodies, with content-length and chunked", async () => {
    for (const padding of [0, 2_000, 100_000, 900_000]) {
      for (const chunked of [false, true]) {
        const { status, body } = await post(listTools(padding), chunked);
        expect(status).toBe(200);
        expect(body.result?.tools?.length).toBeGreaterThan(0);
      }
    }
  });

  test("reads a secret with content-length", async () => {
    await createItem(account, { name: "socket-secret", value: "socket-value", apiKeyIds: [key.id] });
    const code = `return await runelay.read_secret({ name: "socket-secret" });`;
    const params = { name: "execute_write", arguments: { code } };
    const { status, body } = await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params }));
    expect(status).toBe(200);
    expect(body.result?.content?.[0]?.text).toContain("socket-value");
  });

  test("keeps the answers for invalid JSON, a long batch and a body over the limit", async () => {
    const invalid = await post("{bad");
    expect(invalid).toMatchObject({
      status: 400,
      body: { error: { code: -32700, message: "Parse error: Invalid JSON" } },
    });
    const batch = await post(
      `[${Array(MCP_BATCH_LIMIT + 1)
        .fill(listTools())
        .join(",")}]`,
    );
    expect(batch).toMatchObject({ status: 400, body: { error: { code: "INVALID_INPUT" } } });
    const oversized = await post(listTools(env.RUNELAY_BODY_LIMIT_BYTES));
    expect(oversized).toMatchObject({ status: 413, body: { error: { code: "PAYLOAD_TOO_LARGE" } } });
  });
});
