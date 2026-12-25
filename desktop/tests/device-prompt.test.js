import { expect, test } from "bun:test";
import { createDeviceGate, createDevicePrompt } from "../device-prompt.js";
import { GUARD_MS } from "../secret-approval.js";

const setup = (options = {}) => {
  const world = { clock: 0, log: [], id: null };
  const prompt = createDevicePrompt({
    view: {
      show: async ({ id }) => {
        world.log.push("show");
        world.id = id;
        return true;
      },
      hide: () => world.log.push("hide"),
    },
    pause: () => world.log.push("pause"),
    resume: () => world.log.push("resume"),
    now: () => world.clock,
    holdMs: 0,
    ...options,
  });
  const ask = async (run) => {
    const answer = prompt.ask({ payload: {}, run });
    await Bun.sleep(0);
    return { answer };
  };
  return { world, prompt, ask };
};

test("a signature only starts from the window on screen, after the guard time", async () => {
  const { world, prompt, ask } = setup();
  let runs = 0;
  const { answer } = await ask(async () => {
    runs += 1;
    return { outcome: "confirmed", value: { token: "t" } };
  });
  expect(await prompt.decide("other", "approve")).toBe("stale");
  expect(await prompt.decide(world.id, "approve")).toBe("early");
  world.clock = GUARD_MS;
  expect(await prompt.decide(world.id, "password")).toBe("invalid");
  expect(runs).toBe(0);
  expect(await prompt.decide(world.id, "approve")).toBe("done");
  expect(await answer).toEqual({ outcome: "confirmed", value: { token: "t" } });
  expect([runs, world.log]).toEqual([1, ["pause", "show", "hide", "resume"]]);
  expect(prompt.owns(world.id)).toBe(false);
});

test("a failed finger can try again and a refusal closes the window", async () => {
  const { world, prompt, ask } = setup();
  const outcomes = ["cancelled", "refused"];
  const { answer } = await ask(async () => ({ outcome: outcomes.shift() }));
  world.clock = GUARD_MS;
  expect(await prompt.decide(world.id, "approve")).toBe("cancelled");
  expect(await prompt.decide(world.id, "approve")).toBe("stale");
  expect((await answer).outcome).toBe("refused");
});

test.each([
  ["Cancel", (prompt, id) => prompt.decide(id, "deny")],
  ["Esc", (prompt, id) => prompt.cancel(id)],
])("%s stops the finger, and nothing stops it once the signature was sent", async (_name, stop) => {
  for (const committed of [false, true]) {
    const { world, prompt, ask } = setup();
    let release;
    let signal;
    const { answer } = await ask((own, commit) => {
      signal = own;
      if (committed) commit();
      return new Promise((resolve) => {
        release = resolve;
      });
    });
    world.clock = GUARD_MS;
    const pending = prompt.decide(world.id, "approve");
    await Bun.sleep(0);
    await stop(prompt, world.id);
    expect(signal.aborted).toBe(!committed);
    release({ outcome: "confirmed" });
    expect([await pending, (await answer).outcome]).toEqual(committed ? ["done", "confirmed"] : ["stale", "denied"]);
  }
});

test("an unanswered prompt expires and a second one waits its turn", async () => {
  const { prompt, ask } = setup({ limitMs: 20 });
  const { answer } = await ask(async () => ({ outcome: "confirmed" }));
  expect(await prompt.ask({ payload: {}, run: async () => ({}) })).toEqual({ outcome: "busy" });
  expect((await answer).outcome).toBe("expired");
});

const COOLDOWN_MS = 15_000;
const REPEAT_MS = 60_000;

const setupGate = () => {
  const world = { clock: 1_000, opened: 0 };
  const gate = createDeviceGate({ cooldownMs: COOLDOWN_MS, repeatMs: REPEAT_MS, now: () => world.clock });
  const attempt = (outcome, { openMs = 0, touched = false } = {}) =>
    gate.run({
      prepare: async () => ({ run: async (_signal, commit) => commit() }),
      ask: async ({ run }) => {
        world.opened += 1;
        world.clock += openMs;
        if (touched) await run(null, () => {});
        return { outcome };
      },
    });
  return { world, gate, attempt };
};

test("the first cancel is free, the second blocks and the answers say for how long", async () => {
  const { world, attempt } = setupGate();
  expect(await attempt("denied")).toMatchObject({ outcome: "denied", retryAfterMs: null });
  world.clock += REPEAT_MS - 1;
  expect(await attempt("denied")).toMatchObject({ outcome: "denied", retryAfterMs: COOLDOWN_MS });
  expect(await attempt("confirmed")).toEqual({ outcome: "cooldown", retryAfterMs: COOLDOWN_MS });
  world.clock += 5_000.4;
  expect(await attempt("confirmed")).toEqual({ outcome: "cooldown", retryAfterMs: 10_000 });
  world.clock += 9_999;
  expect(await attempt("confirmed")).toEqual({ outcome: "cooldown", retryAfterMs: 1 });
  expect(world.opened).toBe(2);
  world.clock += 1;
  expect((await attempt("confirmed")).outcome).toBe("confirmed");
});

test("a confirmed prompt or a quiet minute clears the count", async () => {
  const { world, attempt } = setupGate();
  await attempt("denied");
  expect((await attempt("confirmed", { touched: true })).retryAfterMs).toBe(null);
  expect((await attempt("denied")).retryAfterMs).toBe(null);
  world.clock += REPEAT_MS;
  expect((await attempt("denied")).retryAfterMs).toBe(null);
  expect((await attempt("denied")).retryAfterMs).toBe(COOLDOWN_MS);
});

test.each([
  ["denied", 0],
  ["cancelled", 0],
  ["failed", 0],
  ["expired", 85_000],
])("a page that reopens the prompt as soon as it ends as %s waits before every one after the second", async (outcome, openMs) => {
  const { world, attempt } = setupGate();
  await attempt(outcome, { openMs });
  await attempt(outcome, { openMs });
  for (let turn = 0; turn < 5; turn += 1) {
    const { opened } = world;
    const blocked = await attempt(outcome, { openMs });
    expect([blocked, world.opened]).toEqual([{ outcome: "cooldown", retryAfterMs: COOLDOWN_MS }, opened]);
    world.clock += blocked.retryAfterMs;
    expect((await attempt(outcome, { openMs })).retryAfterMs).toBe(COOLDOWN_MS);
  }
});

test("what happens after the finger, before a window or in parallel is not counted", async () => {
  const { world, gate, attempt } = setupGate();
  await attempt("denied");
  expect((await attempt("failed", { touched: true })).retryAfterMs).toBe(null);
  const refused = await gate.run({ prepare: async () => ({ error: "needsUnlock" }), ask: async () => ({ outcome: "denied" }) });
  expect(refused).toEqual({ outcome: "needsUnlock", retryAfterMs: null });
  const first = attempt("denied");
  expect(await attempt("denied")).toEqual({ outcome: "busy", retryAfterMs: null });
  expect((await first).retryAfterMs).toBe(COOLDOWN_MS);
  expect(world.opened).toBe(3);
});
