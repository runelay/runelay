import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { NATIVE_TEXT } from "../native-text.js";
import { cleanName, createSecretApproval, GUARD_MS, MAX_NAME_LENGTH, MAX_RENDER_ATTEMPTS, readRequest, secretNameOf } from "../secret-approval.js";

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

const signedName = (value) => ({ fields: [{ name: "secret", value }, { name: "key", value: "Claude Code" }, { name: "mode", value: "hour" }] });

const setup = ({ method = "touchId", outcome = "confirmed", status = 200, loadRequest } = {}) => {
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
    loadRequest,
    describe: async (item, chosen, plan) => {
      world.name = secretNameOf(item, plan.challenge);
      return { id: item.id, method: chosen };
    },
    sendDecision: async (id, decision, proof) => {
      world.sent.push(proof ? [id, decision, proof] : [id, decision]);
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

test("the destination is kept, cleaned, and never loses the end of the host", () => {
  const read = (destination) => readRequest(request(FIRST, { destination }));
  expect(read("api.stripe.com:8443").destination).toBe("api.stripe.com:8443");
  expect(read(undefined).destination).toBeNull();
  const host = `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.evil.example`;
  expect(read(host).destination).toBe(host);
  expect(read(`api.stripe.com.${"x".repeat(5_000)}.evil.example`).destination).toEndWith(".evil.example");
  expect(read("api\u202e.evil.example").destination).toBe("api .evil.example");
  expect(read("\u202e")).toBeNull();
  expect(read({ host: "evil.example" })).toBeNull();
  expect(read("a.example").subject).not.toBe(read("b.example").subject);
  expect(read("a.example").subject).not.toBe(read(null).subject);
});

test("a finger for one destination is not carried to a request for another", async () => {
  const at = (createdAt, destination) => ({ createdAt, destination });
  const { world, approval, ready, ids } = setup({ method: "touchView", outcome: () => new Promise(() => {}) });
  await ready(request(FIRST, at("2026-12-25T12:00:00.000Z", "api.stripe.com")));
  approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(SECOND, at("2026-12-25T12:00:05.000Z", "evil.example"))]);
  expect(world.signals[0].aborted).toBe(true);
  expect(ids()).toEqual([FIRST, SECOND]);
});

test("the tray hears about a new destination even when the count stays the same", async () => {
  const { world, approval } = setup();
  await approval.update([request(FIRST, { destination: "a.example" })]);
  await approval.update([request(FIRST, { destination: "a.example" })]);
  await approval.update([request(FIRST, { destination: "b.example" })]);
  expect(world.counts).toEqual([1, 1]);
  expect(approval.waiting().map(({ destination }) => destination)).toEqual(["b.example"]);
});

test("every language names the secret and the whole host when sending", () => {
  for (const { approval } of Object.values(NATIVE_TEXT)) {
    const names = approval.send("Claude", "stripe-live", "evil.example").flatMap(({ name }) => name ?? []);
    expect(names).toEqual(["Claude", "stripe-live", "evil.example"]);
    expect(approval.menuSend("stripe-live", "evil.example")).toMatch(/stripe-live.*evil\.example/);
  }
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
  [403, "refused"],
])("status %i keeps the request on screen", async (status, expected) => {
  const { approval, ready } = setup({ status });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "deny")).toBe(expected);
  expect(approval.isShown(FIRST)).toBe(true);
});

test("a protected account without a key for this device can only deny here", async () => {
  const { world, approval, ready } = setup({ method: { method: "panel" } });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe("invalid");
  expect(await approval.decide(FIRST, "password")).toBe("invalid");
  expect([world.sent, world.signals]).toEqual([[], []]);
  expect(await approval.decide(FIRST, "deny")).toBe("done");
});

test("a trusted device approves only with its signature", async () => {
  const proof = { challengeId: "challenge", signature: "signature" };
  const { world, approval, ready } = setup({ method: { method: "device", challenge: signedName("stripe-live") }, outcome: "confirmed" });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe("unavailable");
  expect(await approval.decide(FIRST, "password")).toBe("invalid");
  world.outcome = { outcome: "fingersChanged" };
  expect(await approval.decide(FIRST, "approve")).toBe("fingersChanged");
  expect(world.sent).toEqual([]);
  world.outcome = { outcome: "confirmed", proof };
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  expect(world.sent).toEqual([[FIRST, "approve", proof]]);
});

test("a request whose signed fields changed is shown again", async () => {
  const { world, approval, ready, ids } = setup({ method: { method: "device", challenge: signedName("stripe-live") }, outcome: { outcome: "changed" } });
  await ready(request(FIRST));
  expect(await approval.decide(FIRST, "approve")).toBe("stale");
  await Bun.sleep(0);
  expect([ids(), world.sent]).toEqual([[FIRST, FIRST], []]);
});

const THIRD = "33333333-3333-4333-8333-333333333333";
const at = (minute) => ({ createdAt: `2026-12-25T12:0${minute}:00.000Z` });
const listening = () => {
  const fingers = [];
  const outcome = () => new Promise((resolve) => fingers.push(resolve));
  return { fingers, ...setup({ method: "touchView", outcome }) };
};

test("a new request waits while the one on screen is pending and does not touch its finger", async () => {
  const { world, approval, ready, ids, fingers } = listening();
  const [first, second, third] = [request(FIRST, at(1)), request(SECOND, { ...at(2), secretName: "b" }), request(THIRD, { ...at(3), secretName: "c" })];
  await ready(first);
  const deciding = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  const { hidden } = world;
  await approval.update([second, first]);
  await approval.update([third, second, first]);
  expect([ids(), world.hidden, world.signals[0].aborted]).toEqual([[FIRST], hidden, false]);
  fingers[0]("confirmed");
  expect(await deciding).toBe("done");
  await Bun.sleep(5);
  expect([ids(), world.sent]).toEqual([[FIRST, SECOND], [[FIRST, "approve"]]]);
});

test("the queue shows the oldest first, whatever the order of the list", async () => {
  const { world, approval, ready, ids } = setup();
  await ready(request(THIRD, at(3)), request(FIRST, at(1)), request(SECOND, at(2)));
  for (const id of [FIRST, SECOND]) {
    await approval.decide(id, "deny");
    await Bun.sleep(0);
    world.clock += GUARD_MS;
  }
  expect(ids()).toEqual([FIRST, SECOND, THIRD]);
});

test("the one on screen disappearing stops its finger and shows the oldest that waits", async () => {
  const { world, approval, ready, ids } = listening();
  await ready(request(FIRST, at(1)));
  approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(THIRD, { ...at(3), secretName: "c" }), request(SECOND, { ...at(2), secretName: "b" })]);
  expect([ids(), world.signals[0].aborted, world.sent]).toEqual([[FIRST, SECOND], true, []]);
});

test("a replaced request switches at once when no finger is listening", async () => {
  const { approval, ready, ids } = setup();
  await ready(request(FIRST, at(1)));
  await approval.update([request(SECOND, at(2))]);
  expect(ids()).toEqual([FIRST, SECOND]);
});

test.each(["cancelled", "unavailable"])("a replaced request switches only after a finger that ends as %s", async (outcome) => {
  const { world, approval, ready, ids, fingers } = listening();
  await ready(request(FIRST, at(1)));
  const deciding = approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(SECOND, at(2))]);
  expect([ids(), world.signals[0].aborted]).toEqual([[FIRST], false]);
  fingers[0](outcome);
  expect(await deciding).toBe("stale");
  await Bun.sleep(0);
  expect([ids(), world.sent]).toEqual([[FIRST, SECOND], []]);
});

test("a finger for a replaced request never approves the new one, and Esc still closes it", async () => {
  const touched = listening();
  await touched.ready(request(FIRST, at(1)));
  const deciding = touched.approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await touched.approval.update([request(SECOND, at(2))]);
  touched.world.status = 409;
  touched.fingers[0]("confirmed");
  expect(await deciding).toBe("gone");
  await Bun.sleep(0);
  expect([touched.ids(), touched.world.sent]).toEqual([[FIRST, SECOND], [[FIRST, "approve"]]]);
  const closed = listening();
  await closed.ready(request(FIRST, at(1)));
  closed.approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await closed.approval.update([request(SECOND, at(2))]);
  await closed.approval.dismiss(FIRST);
  expect([closed.world.signals[0].aborted, closed.ids()]).toEqual([true, [FIRST, SECOND]]);
});

test("a paused controller drops the finger and shows the request again afterwards", async () => {
  const { world, approval, ready, ids } = setup({ method: "touchView", outcome: () => new Promise(() => {}) });
  await ready(request(FIRST));
  approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  approval.pause();
  expect(world.signals[0].aborted).toBe(true);
  await approval.update([request(FIRST), request(SECOND)]);
  expect(ids()).toEqual([FIRST]);
  await approval.resume();
  expect(ids()).toEqual([FIRST, FIRST]);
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

const HIDDEN_NAMES = [undefined, null, "", "  ", "\u200B\u202E", "\u3164", "\u2800", "\u0301", "\u2800".repeat(65), "\u2800".repeat(3_000), `${"\u2800".repeat(50)}a${"\u2800".repeat(50)}`];

test.each(["button", "touchView", "touchId", "windowsHello", "systemPassword"])("a request without a visible name is never approved here with %s", async (method) => {
  for (const secretName of HIDDEN_NAMES) {
    const { world, approval, ready } = setup({ method });
    await ready(request(FIRST, { secretName, destination: "api.stripe.com" }));
    expect(world.shown).toEqual([{ id: FIRST, method: "panel", focus: false }]);
    expect(await approval.decide(FIRST, "approve")).toBe("invalid");
    expect(await approval.decide(FIRST, "password")).toBe("invalid");
    expect([world.sent, world.signals]).toEqual([[], []]);
    expect(approval.waiting()[0]).toMatchObject({ secret: null, destination: "api.stripe.com" });
    expect(await approval.decide(FIRST, "deny")).toBe("done");
    expect(world.sent).toEqual([[FIRST, "deny"]]);
  }
});

test("missing, conflicting or ambiguous signed details only allow denial here", async () => {
  const listed = readRequest(request(FIRST));
  expect(secretNameOf(listed, undefined)).toBe("stripe-live");
  expect(secretNameOf(listed, signedName("stripe-live"))).toBe("stripe-live");
  const { fields } = signedName("stripe-live");
  const vault = readRequest(request(FIRST, { vaultName: "Web" }));
  expect(secretNameOf(vault, { fields: [...fields, { name: "vault", value: "Other" }] })).toBeNull();
  for (const challenge of [
    signedName("other"),
    signedName(""),
    signedName("\u2800"),
    signedName("\u2800".repeat(65)),
    { fields: fields.slice(1) },
    { fields: [...fields, { name: "secret", value: "other" }] },
    { fields: [fields[0], fields[1], { name: "mode", value: "always" }] },
    { fields: [fields[0], { name: "key", value: "other" }, fields[2]] },
  ]) {
    expect(secretNameOf(listed, challenge)).toBe(null);
    const { world, approval, ready } = setup({ method: { method: "device", challenge } });
    await ready(request(FIRST));
    expect(world.shown[0].method).toBe("panel");
    expect(await approval.decide(FIRST, "approve")).toBe("invalid");
    expect([world.sent, world.signals]).toEqual([[], []]);
    expect(await approval.decide(FIRST, "deny")).toBe("done");
    expect(world.sent).toEqual([[FIRST, "deny"]]);
  }
});

test("only a matching pending detail can fill an absent name without a device challenge", async () => {
  for (const patch of [{ id: SECOND }, { status: "expired" }, { apiKeyId: "other" }, { approval: "always" }, { vaultName: "other" }, { secretName: null }, { secretName: "a\u202eb" }]) {
    const { world, approval, ready } = setup({ loadRequest: async (id) => ({ status: 200, data: request(id, patch) }) });
    await ready(request(FIRST, { secretName: null, name: "untrusted" }));
    expect(world.name).toBeNull();
    expect(await approval.decide(FIRST, "approve")).toBe("invalid");
    expect(await approval.decide(FIRST, "deny")).toBe("done");
    expect(world.signals).toEqual([]);
  }
  const loaded = [];
  const { world, approval, ready } = setup({
    loadRequest: async (id) => {
      loaded.push(id);
      return { status: 200, data: request(id) };
    },
  });
  await ready(request(FIRST, { secretName: null }));
  expect([loaded, world.name]).toEqual([[FIRST], "stripe-live"]);
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  expect([world.asked, world.sent]).toEqual([["touchId"], [[FIRST, "approve"]]]);
});

test("a late detail cannot name a different request and reopening fetches the name again", async () => {
  const loaded = [];
  let finish;
  const { approval, world, ids } = setup({
    loadRequest: async (id) => {
      loaded.push(id);
      if (loaded.length === 1) await new Promise((resolve) => { finish = resolve; });
      return { status: 200, data: request(id, { secretName: id === FIRST ? "first" : "second" }) };
    },
  });
  const first = approval.update([request(FIRST, { secretName: null })]);
  await Bun.sleep(0);
  await approval.update([request(SECOND, { secretName: null })]);
  finish();
  await first;
  expect([ids(), world.name]).toEqual([[SECOND], "second"]);
  await approval.dismiss(SECOND);
  await approval.open();
  expect(loaded).toEqual([FIRST, SECOND, SECOND]);
});

test("a signed name keeps the trusted device flow when the list has none", async () => {
  const proof = { challengeId: "challenge", signature: "signature" };
  const { world, approval, ready } = setup({ method: { method: "device", challenge: signedName("signed") }, outcome: { outcome: "confirmed", proof } });
  await ready(request(FIRST, { secretName: null }));
  expect(world.shown[0].method).toBe("device");
  expect(await approval.decide(FIRST, "approve")).toBe("done");
  expect(world.sent).toEqual([[FIRST, "approve", proof]]);
});

test("requests without a name are never taken for one another", async () => {
  const { world, approval, ready, ids } = setup({
    method: { method: "device", challenge: signedName("signed") },
    outcome: () => new Promise(() => {}),
  });
  await ready(request(FIRST, { ...at(1), secretName: null }));
  approval.decide(FIRST, "approve");
  await Bun.sleep(0);
  await approval.update([request(SECOND, { ...at(2), secretName: null })]);
  expect([ids(), world.signals[0].aborted, world.sent]).toEqual([[FIRST, SECOND], true, []]);
  expect(await approval.decide(FIRST, "deny")).toBe("stale");
});

test("a long name that was shortened still counts as a name", () => {
  const { secret } = readRequest(request(FIRST, { secretName: `${"a".repeat(80)}-production` }));
  expect(secret).toMatch(/^a+…a+-production$/);
  const long = `${"a".repeat(80)}-production`;
  const listed = readRequest(request(FIRST, { secretName: long }));
  expect(secretNameOf(listed, signedName(long))).toBe(long);
  const different = long.replace(/^a{40}/, `${"a".repeat(39)}b`);
  expect(cleanName(different)).toBe(secret);
  expect(secretNameOf(listed, signedName(different))).toBeNull();
});
