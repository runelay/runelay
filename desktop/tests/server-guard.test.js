import { expect, test } from "bun:test";
import { createConfirmGate } from "../agent-key.js";
import { createServerGuard } from "../server-guard.js";

const setup = ({ main = true, local = false } = {}) => {
  let clock = 0;
  const gate = createConfirmGate({ cooldownMs: 1000, now: () => clock });
  const guard = createServerGuard({
    fromMainWindow: () => main,
    fromLocalUi: () => local,
    gate,
    busy: { error: "busy" },
    cooldown: { error: "cooldown" },
  });
  return { guard, advance: (ms) => (clock += ms) };
};

test("requests outside the main window are refused", () => {
  const { guard } = setup({ main: false });
  expect(() => guard(() => ({ error: null }))({})).toThrow("forbidden");
});

test("the local ui runs the handler directly and is told it is local", async () => {
  const { guard } = setup({ local: true });
  const seen = [];
  const handler = guard((context, id) => {
    seen.push([context.local, id]);
    context.cancel();
    return { error: null };
  });
  expect(await handler({}, "a")).toEqual({ error: null });
  expect(await handler({}, "b")).toEqual({ error: null });
  expect(seen).toEqual([
    [true, "a"],
    [true, "b"],
  ]);
});

test("remote pages run one request at a time and cool down after a refusal", async () => {
  const { guard, advance } = setup();
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const slow = guard(async (context) => {
    expect(context.local).toBe(false);
    await pending;
    context.cancel();
    return { error: "cancelled" };
  });
  const first = slow({});
  expect(await slow({})).toEqual({ error: "busy" });
  release();
  expect(await first).toEqual({ error: "cancelled" });
  expect(await slow({})).toEqual({ error: "cooldown" });
  advance(1001);
  const quick = guard(() => ({ error: null }));
  expect(await quick({})).toEqual({ error: null });
});
