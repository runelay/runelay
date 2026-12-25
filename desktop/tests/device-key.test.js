import { expect, test } from "bun:test";
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHALLENGE_USE_MS, createDeviceKey, createDeviceStore, readChallenge, signedBytes, UNLOCK_HEADER } from "../device-key.js";

const ORIGIN = "https://acme.example";
const REQUEST = "11111111-1111-4111-8111-111111111111";
const UNLOCK = { token: "first-token", expiresAt: "later" };
const FIELDS = [
  { name: "secret", value: "stripe-live" },
  { name: "vault", value: "" },
  { name: "mode", value: "hour" },
];

const verifies = (publicKey, message, signature) => {
  const point = Buffer.from(publicKey, "base64");
  const jwk = { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") };
  return verify("sha256", message, createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64"));
};

const setup = ({ enabledAt = "2026-12-25T12:00:00.000Z" } = {}) => {
  const file = join(mkdtempSync(join(tmpdir(), "runelay-device-")), "device-keys.json");
  const world = {
    clock: 0,
    fingers: Buffer.from("fingers"),
    canSign: true,
    touches: [],
    attached: false,
    calls: [],
    challenges: [],
    fields: FIELDS,
    origin: ORIGIN,
    protection: { enabledAt, devices: [] },
    protectionStatus: 200,
    deviceStatus: 201,
    publicKeys: [],
  };
  const touchView = {
    canSign: () => world.canSign,
    fingers: () => world.fingers,
    createKey: () => {
      const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
      const { x, y } = publicKey.export({ format: "jwk" });
      return {
        key: privateKey.export({ format: "der", type: "pkcs8" }),
        publicKey: Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]),
        fingers: world.fingers,
      };
    },
    attach: () => {
      world.attached = true;
    },
    detach: () => {
      world.attached = false;
    },
    cancel: () => {},
    sign: async (_reason, key, message) => {
      world.touches.push(message);
      const outcome = world.touch?.() ?? "confirmed";
      if (outcome !== "confirmed") return { outcome, signature: null };
      return { outcome, signature: sign("sha256", message, createPrivateKey({ key, format: "der", type: "pkcs8" })) };
    },
  };
  const request = async (path, { body, headers } = {}) => {
    world.calls.push({ path, body, headers });
    if (path === "/v1/protection") return { status: world.protectionStatus, data: world.protection };
    if (path === "/v1/protection/challenges") {
      const id = `challenge-${world.challenges.length}`;
      const fields = body.action === "approve" ? world.fields : [];
      const challenge = { id, origin: world.origin, userId: "user", nonce: `nonce-${id}`, action: body.action, fields };
      world.challenges.push(challenge);
      return { status: 201, data: challenge };
    }
    const challenge = world.challenges.find(({ id }) => id === body.challengeId);
    if (path === "/v1/protection/devices") {
      if (world.deviceStatus !== 201) return { status: world.deviceStatus, data: null };
      if (!verifies(body.publicKey, signedBytes(challenge), body.signature)) return { status: 403, data: null };
      world.publicKeys.push(body.publicKey);
      world.protection = { enabledAt: "now", devices: [...world.protection.devices, { id: `device-${world.publicKeys.length}` }] };
      return { status: 201, data: { protection: world.protection, recoveryCodes: ["code"], unlock: UNLOCK } };
    }
    const known = world.publicKeys.some((publicKey) => verifies(publicKey, signedBytes(challenge), body.signature));
    return known ? { status: 200, data: { token: "token", expiresAt: "later" } } : { status: 403, data: null };
  };
  const store = createDeviceStore(file);
  const device = createDeviceKey({
    origin: () => ORIGIN,
    request,
    store,
    touchView,
    touchSpot: () => ({ handle: Buffer.alloc(8), x: 0, y: 0, size: 36 }),
    name: () => "Test Mac",
    copy: () => ({ device: { reason: { approve: "approve", unlock: "unlock", enroll: "enroll" } } }),
    now: () => world.clock,
  });
  const run = async (prepared) => prepared.run(new AbortController().signal, () => {});
  const enroll = async () => run(await device.prepareEnrollment("setup-token"));
  return { world, device, store, file, run, enroll };
};

test("the signed bytes are each part with its length in front", () => {
  const challenge = { origin: "o", userId: "u", id: "c", nonce: "n", action: "approve", fields: [{ name: "secret", value: "é" }, { name: "vault", value: "" }] };
  const part = (text) => `${Buffer.byteLength(text).toString(16).padStart(8, "0")}${Buffer.from(text).toString("hex")}`;
  expect(signedBytes(challenge).toString("hex")).toBe(["runelay-device-v1", "o", "u", "c", "n", "approve", "é", ""].map(part).join(""));
  const moved = { ...challenge, fields: [{ name: "secret", value: "" }, { name: "vault", value: "é" }] };
  expect(signedBytes(moved).equals(signedBytes(challenge))).toBe(false);
});

test("a challenge for another server, another action or with text the window cannot show is refused", () => {
  const raw = { id: "c", origin: ORIGIN, userId: "u", nonce: "n", action: "approve", fields: FIELDS };
  const want = { origin: ORIGIN, action: "approve" };
  expect(readChallenge(raw, want)?.fields).toEqual(FIELDS);
  for (const patch of [
    { origin: "https://evil.example" },
    { origin: `${ORIGIN}/` },
    { action: "unlock" },
    { id: "" },
    { fields: [] },
    { fields: [{ name: "secret", value: "a\u202Eb" }] },
    { fields: [{ name: "secret", value: "a".repeat(301) }] },
    { fields: [{ name: "secret", value: 1 }] },
    { fields: null },
  ]) {
    expect(readChallenge({ ...raw, ...patch }, want)).toBe(null);
  }
  expect(readChallenge({ ...raw, action: "unlock" }, { origin: ORIGIN, action: "unlock" })).toBe(null);
});

test("enrolling signs the challenge with the new key, sends the token and keeps the key for that server and user", async () => {
  const { world, device, store, file, enroll } = setup({ enabledAt: null });
  expect(await device.status()).toEqual({ supported: true, state: "none", deviceId: null });
  expect(await enroll()).toEqual({ outcome: "confirmed", value: { protection: world.protection, recoveryCodes: ["code"], unlock: UNLOCK } });
  expect(world.touches.length).toBe(1);
  const sent = world.calls.filter(({ headers }) => headers);
  expect(sent.map(({ path, headers }) => [path, headers[UNLOCK_HEADER]])).toEqual([
    ["/v1/protection/challenges", "setup-token"],
    ["/v1/protection/devices", "setup-token"],
  ]);
  expect(store.find(ORIGIN, "user").deviceId).toBe("device-1");
  expect([store.find(ORIGIN, "other"), store.find("https://other.example", "user")]).toEqual([null, null]);
  expect(statSync(file).mode & 0o777).toBe(0o600);
  expect(await device.status()).toEqual({ supported: true, state: "enrolled", deviceId: "device-1" });
});

test("a refused enrolment keeps nothing and one without an answer keeps the key", async () => {
  for (const [status, outcome, kept] of [
    [403, "refused", false],
    [0, "failed", true],
  ]) {
    const { world, store, enroll } = setup({ enabledAt: null });
    world.deviceStatus = status;
    expect(await enroll()).toEqual({ outcome });
    expect(Boolean(store.find(ORIGIN, "user"))).toBe(kept);
  }
});

test("one touch unlocks and approves, over exactly the fields of the challenge", async () => {
  const { world, device, enroll, run } = setup();
  await enroll();
  world.touches = [];
  expect(await run(await device.prepareUnlock())).toEqual({ outcome: "confirmed", value: { token: "token", expiresAt: "later" } });
  expect(world.touches.length).toBe(1);
  const plan = await device.plan(REQUEST);
  expect([plan.method, plan.challenge.fields]).toEqual(["device", FIELDS]);
  const { outcome, proof } = await device.approve(plan, REQUEST, new AbortController().signal);
  expect([outcome, proof.challengeId, world.touches.length, world.attached]).toEqual(["confirmed", plan.challenge.id, 2, false]);
  expect(verifies(world.publicKeys[0], signedBytes(plan.challenge), proof.signature)).toBe(true);
});

test("only an account without protection keeps the plain confirmation", async () => {
  const { world, device, enroll } = setup({ enabledAt: null });
  expect(await device.plan(REQUEST)).toEqual({ method: null });
  world.protectionStatus = 404;
  expect(await device.plan(REQUEST)).toEqual({ method: null });
  world.protection = { enabledAt: "now", devices: [] };
  for (const status of [0, 200, 401, 500]) {
    world.protectionStatus = status;
    expect((await device.plan(REQUEST)).method).toBe("panel");
  }
  world.protectionStatus = 200;
  await enroll();
  expect((await device.plan(REQUEST)).method).toBe("device");
  world.canSign = false;
  expect((await device.plan(REQUEST)).method).toBe("panel");
  world.canSign = true;
  world.origin = "https://evil.example";
  expect((await device.plan(REQUEST)).method).toBe("panel");
  world.origin = ORIGIN;
  world.protection = { enabledAt: "now", devices: [] };
  expect([(await device.plan(REQUEST)).method, (await device.status()).state]).toEqual(["panel", "none"]);
  expect((await device.prepareUnlock()).error).toBe("notEnrolled");
});

test("a key that stopped working after the fingers changed is its own state until this Mac is added again", async () => {
  const { world, device, enroll, run } = setup();
  await enroll();
  world.touch = () => "failed";
  const plan = await device.plan(REQUEST);
  expect((await device.approve(plan, REQUEST, new AbortController().signal)).outcome).toBe("unavailable");
  expect((await device.status()).state).toBe("enrolled");
  world.fingers = Buffer.from("other fingers");
  expect((await device.approve(plan, REQUEST, new AbortController().signal)).outcome).toBe("fingersChanged");
  expect((await device.status()).state).toBe("invalidated");
  expect(await device.plan(REQUEST)).toEqual({ method: "panel", reason: "fingersChanged" });
  expect((await device.prepareUnlock()).error).toBe("fingersChanged");
  world.touch = undefined;
  await enroll();
  expect((await device.status()).state).toBe("enrolled");
  expect((await run(await device.prepareUnlock())).outcome).toBe("confirmed");
});

test("an old or used challenge is replaced before the finger, unless what it says changed", async () => {
  const { world, device, enroll } = setup();
  await enroll();
  const plan = await device.plan(REQUEST);
  const first = plan.challenge.id;
  world.clock += CHALLENGE_USE_MS;
  const approve = () => device.approve(plan, REQUEST, new AbortController().signal);
  const renewed = await approve();
  expect([renewed.outcome, renewed.proof.challengeId === first]).toEqual(["confirmed", false]);
  expect((await approve()).proof.challengeId).not.toBe(renewed.proof.challengeId);
  world.fields = [{ name: "secret", value: "other" }];
  const touches = world.touches.length;
  expect(await approve()).toEqual({ outcome: "changed" });
  expect(world.touches.length).toBe(touches);
});

test("an aborted request signs nothing that reaches the server", async () => {
  const { device, enroll } = setup();
  await enroll();
  const plan = await device.plan(REQUEST);
  const controller = new AbortController();
  const pending = device.approve(plan, REQUEST, controller.signal);
  controller.abort();
  expect(await pending).toEqual({ outcome: "cancelled" });
});
