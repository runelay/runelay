import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { cleanName } from "./secret-approval.js";
import { inTouchView } from "./verify-person.js";

export const SIGNATURE_CONTEXT = "runelay-device-v1";
export const UNLOCK_HEADER = "x-runelay-unlock-token";
export const CHALLENGE_USE_MS = 90_000;
const MAX_FIELDS = 12;
const MAX_FIELD_LENGTH = 300;
const MAX_ID_LENGTH = 128;
const REFUSED_STATUSES = new Set([400, 403, 409, 422, 429]);

export const signedBytes = ({ origin, userId, id, nonce, action, fields }) =>
  Buffer.concat(
    [SIGNATURE_CONTEXT, origin, userId, id, nonce, action, ...fields.map(({ value }) => value)].flatMap((part) => {
      const bytes = Buffer.from(part, "utf8");
      const length = Buffer.alloc(4);
      length.writeUInt32BE(bytes.length);
      return [length, bytes];
    }),
  );

const isId = (value) => typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH;

const isExact = (value) => typeof value === "string" && (value === "" || cleanName(value, MAX_FIELD_LENGTH) === value);

const readField = (field) =>
  isExact(field?.name) && field.name && isExact(field.value) ? { name: field.name, value: field.value } : null;

export const readChallenge = (raw, { origin, action }) => {
  if (!raw || raw.origin !== origin || raw.action !== action || ![raw.id, raw.userId, raw.nonce].every(isId)) return null;
  if (!Array.isArray(raw.fields) || raw.fields.length > MAX_FIELDS) return null;
  const fields = raw.fields.map(readField);
  if (fields.includes(null) || (action === "approve") !== fields.length > 0) return null;
  return { id: raw.id, origin, userId: raw.userId, nonce: raw.nonce, action, fields };
};

export const createDeviceStore = (file) => {
  const read = () => {
    try {
      const stored = JSON.parse(readFileSync(file, "utf8"));
      return Array.isArray(stored?.keys) ? stored.keys.filter((entry) => entry && typeof entry.key === "string") : [];
    } catch {
      return [];
    }
  };
  const isFor = (origin, userId) => (entry) => entry.origin === origin && entry.userId === userId;
  return {
    find: (origin, userId) => read().find(isFor(origin, userId)) ?? null,
    list: (origin) => read().filter((entry) => entry.origin === origin),
    save: (entry) => {
      const others = read().filter((other) => !isFor(entry.origin, entry.userId)(other));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.new`, JSON.stringify({ keys: [...others, entry] }, null, 2), { mode: 0o600 });
      chmodSync(`${file}.new`, 0o600);
      renameSync(`${file}.new`, file);
    },
  };
};

const sameFields = (left, right) => left.userId === right.userId && JSON.stringify(left.fields) === JSON.stringify(right.fields);

const outcomeOf = (status) => {
  if (status === 404) return "unsupported";
  if (status === 401) return "signedOut";
  return REFUSED_STATUSES.has(status) ? "refused" : "failed";
};

export const createDeviceKey = ({ origin, request, store, touchView, touchSpot, takeKey = () => {}, name, copy, now = Date.now }) => {
  const canSign = () => {
    try {
      return Boolean(touchView?.canSign());
    } catch {
      return false;
    }
  };

  const headers = (token) => (token ? { [UNLOCK_HEADER]: token } : undefined);

  const challenge = async (body, token) => {
    const { status, data } = await request("/v1/protection/challenges", { method: "POST", body, headers: headers(token) });
    if (status !== 200 && status !== 201) return { error: outcomeOf(status) };
    const read = readChallenge(data, { origin: origin(), action: body.action });
    return read ? { challenge: { ...read, takenAt: now() } } : { error: "mismatch" };
  };

  const protection = () => request("/v1/protection");

  const isListed = (entry, devices) => !entry.deviceId || devices.some(({ id }) => id === entry.deviceId);

  const usable = (entry, devices) => Boolean(entry) && entry.invalid !== true && isListed(entry, devices);

  const sign = async (entry, taken, signal) => {
    const left = AbortSignal.timeout(Math.max(CHALLENGE_USE_MS - (now() - taken.takenAt), 1));
    const result = await inTouchView({ touchView, touchSpot, signal: AbortSignal.any([signal, left]) }, () => {
      takeKey();
      return touchView.sign(copy().device.reason[taken.action], Buffer.from(entry.key, "base64"), signedBytes(taken));
    });
    if (signal.aborted) return { outcome: "cancelled" };
    if (left.aborted) return { outcome: "expired" };
    if (typeof result === "string") return { outcome: result };
    if (result.outcome === "confirmed" && result.signature?.length) {
      return { outcome: "confirmed", proof: { challengeId: taken.id, signature: Buffer.from(result.signature).toString("base64") } };
    }
    const changed = result.outcome === "failed" && touchView.fingers()?.toString("base64") !== entry.fingers;
    if (result.outcome !== "invalid" && !changed) return { outcome: result.outcome === "cancelled" ? "cancelled" : "unavailable" };
    if (store.find(entry.origin, entry.userId)?.key === entry.key) store.save({ ...entry, invalid: true });
    return { outcome: "fingersChanged" };
  };

  const current = async () => {
    const { status, data } = await protection();
    const devices = Array.isArray(data?.devices) ? data.devices : [];
    const listed = store.list(origin()).filter((entry) => isListed(entry, devices));
    return { status, data, devices, entry: listed.find((entry) => entry.deviceId) ?? listed[0] ?? null };
  };

  return {
    status: async () => {
      const { status, data, entry } = await current();
      const known = status === 200 && data ? entry : null;
      const state = known && data.enabledAt ? (known.invalid ? "invalidated" : "enrolled") : "none";
      return { supported: canSign(), state, deviceId: state === "none" ? null : (known.deviceId ?? null) };
    },
    plan: async (requestId) => {
      const { status, data } = await protection();
      if (status === 404 || (status === 200 && data && data.enabledAt === null)) return { method: null };
      if (status !== 200 || !data?.enabledAt || !Array.isArray(data.devices) || !canSign()) return { method: "panel" };
      const listed = store.list(origin()).filter((entry) => isListed(entry, data.devices));
      if (!listed.some((entry) => usable(entry, data.devices))) {
        return { method: "panel", reason: listed.length ? "fingersChanged" : undefined };
      }
      const taken = await challenge({ action: "approve", requestId });
      const entry = taken.challenge && store.find(origin(), taken.challenge.userId);
      return usable(entry, data.devices) ? { method: "device", entry, challenge: taken.challenge } : { method: "panel" };
    },
    approve: async (plan, requestId, signal) => {
      for (;;) {
        if (plan.used || now() - plan.challenge.takenAt >= CHALLENGE_USE_MS) {
          const next = await challenge({ action: "approve", requestId });
          if (signal.aborted) return { outcome: "cancelled" };
          if (next.error === "unsupported") return { outcome: "changed" };
          if (next.error) return { outcome: next.error === "mismatch" ? "refused" : next.error };
          if (!sameFields(next.challenge, plan.challenge)) return { outcome: "changed" };
          plan.challenge = next.challenge;
          plan.used = false;
        }
        const result = await sign(plan.entry, plan.challenge, signal);
        if (result.outcome === "expired") continue;
        if (result.outcome === "confirmed") plan.used = true;
        return result;
      }
    },
    prepareUnlock: async () => {
      if (!canSign()) return { error: "unsupported" };
      const { status, data } = await protection();
      if (status !== 200 || !data) return { error: outcomeOf(status) };
      const taken = await challenge({ action: "unlock" });
      if (taken.error) return taken;
      const entry = store.find(origin(), taken.challenge.userId);
      if (!entry || !isListed(entry, data.devices ?? [])) return { error: "notEnrolled" };
      if (entry.invalid) return { error: "fingersChanged" };
      return {
        run: async (signal, commit) => {
          const { outcome, proof } = await sign(entry, taken.challenge, signal);
          if (outcome !== "confirmed") return { outcome };
          commit();
          const answer = await request("/v1/protection/unlock", { method: "POST", body: { method: "device", ...proof } });
          if (typeof answer.data?.token !== "string") return { outcome: outcomeOf(answer.status) };
          return { outcome: "confirmed", value: { token: answer.data.token, expiresAt: answer.data.expiresAt } };
        },
      };
    },
    prepareEnrollment: async (token) => {
      if (!canSign()) return { error: "unsupported" };
      const { status, data } = await protection();
      if (status !== 200 || !Array.isArray(data?.devices)) return { error: outcomeOf(status) };
      const taken = await challenge({ action: "enroll" }, token);
      if (taken.error) return taken;
      const before = new Set(data.devices.map(({ id }) => id));
      const label = name();
      let created;
      return {
        name: label,
        run: async (signal, commit) => {
          created ??= touchView.createKey();
          const entry = {
            origin: origin(),
            userId: taken.challenge.userId,
            deviceId: null,
            key: created.key.toString("base64"),
            fingers: created.fingers.toString("base64"),
          };
          const { outcome, proof } = await sign(entry, taken.challenge, signal);
          if (outcome !== "confirmed") return { outcome };
          commit();
          const answer = await request("/v1/protection/devices", {
            method: "POST",
            headers: headers(token),
            body: { ...proof, name: label, platform: "macOS", publicKey: created.publicKey.toString("base64") },
          });
          const added = answer.data?.protection?.devices;
          if (!Array.isArray(added)) {
            const failed = outcomeOf(answer.status);
            if (failed === "failed") store.save(entry);
            return { outcome: failed };
          }
          const fresh = added.filter(({ id }) => !before.has(id));
          store.save({ ...entry, deviceId: fresh.length === 1 ? fresh[0].id : null });
          const { protection: after, recoveryCodes = null, unlock = null } = answer.data;
          return { outcome: "confirmed", value: { protection: after, recoveryCodes, unlock } };
        },
      };
    },
  };
};
