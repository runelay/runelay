import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { NATIVE_TEXT } from "../native-text.js";
import { cleanName, createSecretApproval, GUARD_MS, MAX_NAME_LENGTH, MAX_RENDER_ATTEMPTS, readRequest } from "../secret-approval.js";

const FIRST = "11111111-1111-4111-8111-111111111111";
const SECOND = "22222222-2222-4222-8222-222222222222";

const request = (id, patch = {}) => ({
  id,
  secretName: "stripe-live",
  apiKeyId: "key",
  apiKeyName: "Claude Code",
  organizationId: "org",
  organizationName: "Acme",
  approval: "hour",
  status: "pending",
  createdAt: "2026-12-25T12:00:00.000Z",
  decidedAt: null,
  expiresAt: "2026-12-25T12:15:00.000Z",
  ...patch,
});

const setup = ({ method = "touchId", outcome = "confirmed", status = 200 } = {}) => {
  const world = { clock: 0, method, outcome, status, shown: [], hidden: 0, focused: 0, sent: [], signals: [], asked: [], counts: [], broken: new Set() };
  const approval = createSecretApproval({
    view: {
      show: async (payload, { focus }) => {
        world.shown.push({ ...payload, focus });
        return !world.broken.has(payload.id);
      },
      hide: () => {
        world.hidden += 1;
      },
      focus: () => {
        world.focused += 1;
      },
    },
    person: {
      method: async () => world.method,
      confirm: async ({ signal, method: asked }) => {
        world.signals.push(signal);
        world.asked.push(asked);
        return typeof world.outcome === "function" ? world.outcome() : world.outcome;
      },
    },
    describe: async (item, chosen) => ({ id: item.id, method: chosen }),
    sendDecision: async (id, decision) => {
      world.sent.push([id, decision]);
      return world.status;
    },
    onCount: (count) => world.counts.push(count),
    now: () => world.clock,
    holdMs: 0,
  });
  const ready = async (...requests) => {
    await approval.update(requests);
    world.clock += GUARD_MS;
  };
  return { world, approval, ready, ids: () => world.shown.map(({ id }) => id) };
};

test("names lose control, bidi and invisible characters", () => {
  expect(cleanName("  a\u202Eb\u0000c\n\u200Bd\u2066  ")).toBe("a b c d");
  expect(cleanName("\u3164\u200D")).toBe(null);
  expect(cleanName(42)).toBe(null);
  expect(cleanName("<b>x</b>")).toBe("<b>x</b>");
});

test("names the server accepts are shown whole and longer ones keep their end", () => {
  const prefix = "a".repeat(MAX_NAME_LENGTH - 11);
  expect(cleanName(`${prefix}-production`)).toBe(`${prefix}-production`);
  const long = "😀".repeat(3_000);
  expect(cleanName(`${long}-staging`).endsWith("-staging")).toBe(true);
  expect(cleanName(`${long}-staging`)).not.toBe(cleanName(`${long}-production`));
  expect(Array.from(cleanName(`${long}-staging`)).length).toBe(MAX_NAME_LENGTH);
  const organization = "o".repeat(80);
  expect(readRequest(request(FIRST, { organizationName: organization })).organization).toBe(organization);
});

test("malformed, decided and unknown requests are ignored", () => {
  expect(readRequest(null)).toBe(null);
  expect(readRequest(request("../../deny"))).toBe(null);
  expect(readRequest(request(FIRST, { status: "approved" }))).toBe(null);
  expect(readRequest(request(FIRST, { approval: "never" }))).toBe(null);
  expect(readRequest(request(FIRST))?.secret).toBe("stripe-live");
});

test("requests show one at a time", async () => {
  const { world, approval, ready, ids } = setup();
  await ready(request(FIRST), request(SECOND));
  expect(ids()).toEqual([FIRST]);
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  await Bun.sleep(5);
  expect(ids()).toEqual([FIRST, SECOND]);
  expect(world.sent).toEqual([[FIRST, "approve"]]);
  expect(world.counts).toEqual([2, 1]);
});

test("a decided request does not come back from a stale list", async () => {
  const { approval, ready, ids } = setup();
  await ready(request(FIRST));
  await approval.decide(FIRST, "deny");
  await approval.update([request(FIRST)]);
  expect(ids()).toEqual([FIRST]);
});

test("a decision for another id never reaches the server", async () => {
  const { world, approval, ready } = setup();
  await ready(request(FIRST), request(SECOND));
  expect(await approval.decide(SECOND, "approve")).toBe("stale");
  expect(await approval.decide(FIRST, "anything")).toBe("invalid");
  expect([world.sent, world.signals]).toEqual([[], []]);
});

test.each(["approve", "deny"])("%s right after the window shows is refused, for each request", async (decision) => {
  const { world, approval } = setup({ method: "button" });
  await approval.update([request(FIRST), request(SECOND)]);
  world.clock = GUARD_MS - 1;
  expect(await approval.decide(FIRST, decision)).toBe("early");
  world.clock = GUARD_MS;
  expect(await approval.decide(FIRST, decision)).toBe("done");
  await Bun.sleep(5);
  expect(await approval.decide(SECOND, decision)).toBe("early");
  world.clock += GUARD_MS;
  expect(await approval.decide(SECOND, decision)).toBe("done");
  expect(world.sent).toEqual([
    [FIRST, decision],
    [SECOND, decision],
  ]);
});

test("a request that fails to render gives way to the next one", async () => {
  const { world, approval, ids } = setup();
  world.broken.add(FIRST);
  await approval.update([request(FIRST), request(SECOND)]);
  expect(ids()).toEqual([FIRST, SECOND]);
  expect(approval.isShown(SECOND)).toBe(true);
});

test("a window that never renders stops after a few attempts and can be retried from the tray", async () => {
  const { world, approval, ids } = setup();
  world.broken.add(FIRST).add(SECOND);
  await approval.update([request(FIRST), request(SECOND)]);
  expect(ids()).toEqual([FIRST, SECOND, FIRST, SECOND]);
  expect(ids().filter((id) => id === FIRST).length).toBe(MAX_RENDER_ATTEMPTS);
  await approval.update([request(FIRST), request(SECOND)]);
  expect(world.shown.length).toBe(4);
  expect(approval.count()).toBe(2);
  world.broken.clear();
  await approval.open();
  expect(approval.isShown(FIRST)).toBe(true);
});

test.each([
  ["cancelled", "cancelled"],
  ["unavailable", "unavailable"],
  ["garbage", "unavailable"],
  [null, "unavailable"],
  [
    () => {
      throw new Error("boom");
    },
    "unavailable",
  ],
])("a confirmation that ends as %p never approves", async (outcome, expected) => {
  const { world, approval, ready } = setup({ outcome });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe(expected);
  expect(await approval.decide(FIRST, "approve")).toBe(expected);
  expect(world.sent).toEqual([]);
  expect(world.signals.length).toBe(2);
});

test("denying asks for no confirmation", async () => {
  const { world, approval, ready } = setup();
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "deny")).toBe("done");
  expect([world.sent, world.signals]).toEqual([[[FIRST, "deny"]], []]);
});

test("the button alone is used only when the machine has no confirmation", async () => {
  const { world, approval, ready } = setup({ method: "button" });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  expect(world.signals).toEqual([]);
});

test("a request decided elsewhere closes the window and drops a late confirmation", async () => {
  let confirm;
  const { world, approval, ready } = setup({
    outcome: () =>
      new Promise((resolve) => {
        confirm = resolve;
      }),
  });
  await ready(request(FIRST));
  const pending = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  const hidden = world.hidden;
  await approval.update([]);
  expect(world.signals[0].aborted).toBe(true);
  expect(world.hidden).toBe(hidden + 1);
  confirm("confirmed");
  expect(await pending).toBe("stale");
  expect(world.sent).toEqual([]);
});

test("a request that changes while the person confirms is shown again", async () => {
  let confirm;
  const { world, approval, ready, ids } = setup({
    outcome: () =>
      new Promise((resolve) => {
        confirm = resolve;
      }),
  });
  await ready(request(FIRST));
  const pending = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(FIRST, { secretName: "other" })]);
  confirm("confirmed");
  expect(await pending).toBe("stale");
  expect(ids()).toEqual([FIRST, FIRST]);
  expect(world.sent).toEqual([]);
});

test("a dismissed request stays pending until it is opened from the tray or changes", async () => {
  const { world, approval, ready, ids } = setup();
  await ready(request(FIRST));
  await approval.dismiss(FIRST);
  await approval.update([request(FIRST)]);
  expect(ids()).toEqual([FIRST]);
  expect([world.sent, approval.count()]).toEqual([[], 1]);
  await approval.open();
  expect(world.shown.at(-1).focus).toBe(true);
  await approval.dismiss(FIRST);
  await approval.update([request(FIRST, { approval: "always" })]);
  expect(ids()).toEqual([FIRST, FIRST, FIRST]);
  expect(world.shown.at(-1).focus).toBe(false);
});

test("opening from the tray focuses the window already on screen", async () => {
  const { world, approval, ready } = setup();
  await ready(request(FIRST));
  await approval.open();
  expect([world.focused, world.shown.length]).toEqual([1, 1]);
});

test.each([
  [0, "failed"],
  [500, "failed"],
  [401, "signedOut"],
])("status %i keeps the request on screen", async (status, expected) => {
  const { approval, ready } = setup({ status });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "deny")).toBe(expected);
  expect(approval.isShown(FIRST)).toBe(true);
});

test("a stopped controller neither shows nor decides", async () => {
  const { world, approval, ready } = setup();
  await ready(request(FIRST));
  approval.stop();
  expect(await approval.decide(FIRST, "approve")).toBe("stale");
  await approval.update([request(SECOND)]);
  expect([world.sent, world.shown.length]).toEqual([[], 1]);
});

test("an approved request stays on screen for a moment, whatever the list says", async () => {
  const { world, approval, ready, ids } = setup();
  await ready(request(FIRST), request(SECOND));
  const { hidden } = world;
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  approval.update([request(SECOND)]);
  expect([world.hidden, ids()]).toEqual([hidden, [FIRST]]);
  expect(await approval.decide(FIRST, "deny")).toBe("busy");
  await Bun.sleep(5);
  expect(ids()).toEqual([FIRST, SECOND]);
  expect(world.sent).toEqual([[FIRST, "approve"]]);
});

test.each([404, 409])("status %i closes the request without calling it approved", async (status) => {
  const { approval, ready } = setup({ status });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe("gone");
  expect(approval.isShown(FIRST)).toBe(false);
});

test("the Mac password is a choice only for requests that listen to the finger", async () => {
  const finger = setup({ method: "touchView", outcome: "unavailable" });
  await finger.ready(request(FIRST));
  expect(await finger.approval.decide(FIRST, "approve")).toBe("unavailable");
  finger.world.outcome = "confirmed";
  expect(await finger.approval.decide(FIRST, "password")).toBe("done");
  expect(finger.world.asked).toEqual(["touchView", "password"]);
  expect(finger.world.sent).toEqual([[FIRST, "approve"]]);
  const button = setup({ method: "button" });
  await button.ready(request(FIRST));
  expect(await button.approval.decide(FIRST, "password")).toBe("invalid");
  expect(button.world.sent).toEqual([]);
});

test.each([
  ["Esc", (approval) => approval.dismiss(FIRST)],
  ["Deny", (approval) => approval.decide(FIRST, "deny")],
  ["a decision elsewhere", (approval) => approval.update([request(SECOND)])],
  ["a server switch", (approval) => approval.stop()],
])("%s stops the finger first and a late finger approves nothing", async (_name, act) => {
  const fingers = [];
  const { world, approval, ready } = setup({ method: "touchView", outcome: () => new Promise((resolve) => fingers.push(resolve)) });
  await ready(request(FIRST), request(SECOND));
  const listening = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  const acted = act(approval);
  expect(world.signals[0].aborted).toBe(true);
  fingers[0]("confirmed");
  expect(await listening).toBe("stale");
  await acted;
  expect(world.sent.filter(([, decision]) => decision === "approve")).toEqual([]);
});

test("each queued request listens to its own finger", async () => {
  const fingers = [];
  const { world, approval, ready } = setup({ method: "touchView", outcome: () => new Promise((resolve) => fingers.push(resolve)) });
  await ready(request(FIRST), request(SECOND));
  const first = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(SECOND)]);
  world.clock += GUARD_MS;
  const second = approval.decide(SECOND, "approve");
  await Bun.sleep(0);
  fingers[0]("confirmed");
  expect([await first, world.sent]).toEqual(["stale", []]);
  fingers[1]("confirmed");
  expect([await second, world.sent]).toEqual(["done", [[SECOND, "approve"]]]);
  expect(world.signals[0]).not.toBe(world.signals[1]);
});

test("the page only writes names as text", () => {
  const source = readFileSync(new URL("../approval/approval.js", import.meta.url), "utf8");
  expect(source).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});

test("every language has the same approval text", () => {
  const keys = (value) =>
    Object.entries(value).flatMap(([key, entry]) => {
      if (Array.isArray(entry)) return [`${key}:${entry.length > 0 && entry.every(({ text, name }) => Boolean(text ?? name))}`];
      return [key, ...(entry && typeof entry === "object" ? keys(entry) : [])];
    });
  const reference = keys(NATIVE_TEXT.en.approval);
  expect(reference).not.toContain("waiting:false");
  for (const { approval } of Object.values(NATIVE_TEXT)) expect(keys(approval)).toEqual(reference);
});
