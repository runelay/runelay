import { expect, test } from "bun:test";
import { respondToCall, streamableCall } from "@/modules/gateway/mcp/slow-call";
const accept = "application/json, text/event-stream";
const payload = { jsonrpc: "2.0", id: 0, method: "tools/call", params: { name: "execute" } };
const body = JSON.stringify(payload);
test("only a single call with an id and negotiated event stream can switch to SSE", () => {
  expect(streamableCall(accept, body)).toBe(0);
  for (const h of ["application/json", accept + ";q=0.0", "text/event-stream", accept + "-invalid"])
    expect(streamableCall(h, body)).toBeNull();
  for (const data of [[payload], { ...payload, id: undefined }, { ...payload, method: "tools/list" }, null])
    expect(streamableCall(accept, JSON.stringify(data))).toBeNull();
});
test("keeps a fast JSON response untouched", async () => {
  const response = Response.json({ id: 0 });
  expect(
    await respondToCall(Promise.resolve(response), 0, () => {
      throw Error("early detach");
    }),
  ).toBe(response);
});
test("a slow operation gets heartbeats and exactly one final response", async () => {
  const task = Promise.withResolvers<Response>();
  let detached = 0;
  const response = await respondToCall(task.promise, 0, () => detached++, 6);
  expect(response.headers.get("content-type")).toBe("text/event-stream");
  expect(detached).toBe(1);
  const text = response.text();
  await Bun.sleep(25);
  task.resolve(Response.json({ jsonrpc: "2.0", id: 0, result: { ok: true } }));
  const data = await text;
  expect(data.match(/: keep-alive/g)?.length).toBeGreaterThan(1);
  expect(data.match(/event: message/g)).toHaveLength(1);
  expect(data).toEndWith('data: {"jsonrpc":"2.0","id":0,"result":{"ok":true}}\n\n');
});
test("a late error is a final RPC error and has no exception details", async () => {
  const task = Promise.withResolvers<Response>();
  const response = await respondToCall(task.promise, "a", () => {}, 1);
  task.reject(Error("private detail"));
  const data = await response.text();
  expect(data).toContain('"id":"a","error":{"code":-32603');
  expect(data).not.toContain("private detail");
});
test("closing the stream detaches delivery without cancelling the running operation", async () => {
  const task = Promise.withResolvers<Response>();
  const response = await respondToCall(task.promise, 1, () => {}, 1);
  await response.body?.cancel();
  task.resolve(Response.json({ id: 1 }));
  await task.promise;
});
