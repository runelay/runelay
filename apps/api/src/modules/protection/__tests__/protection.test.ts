import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import type {
  AccountSessionView,
  ProtectionChallengeView,
  ProtectionMethodAddedView,
  ProtectionTokenView,
  ProtectionView,
  RecoveryCodesView,
  TotpSetupView,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { auth } from "@/modules/auth/lib/better-auth";
import { signedBytes } from "@/modules/protection/utils/device-signature";
import { matchTotpStep, stepAt, toBase32, totpCode, totpUri } from "@/modules/protection/utils/totp";
import { PASSWORD } from "../../../../test/auth-helpers";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import {
  ask,
  challengeFor,
  codeNow,
  enroll,
  forgetTotpStep,
  fromBase32,
  type Guarded,
  newDevice,
  protect,
  secondSession,
  setupToken,
  sha256,
  signChallenge,
  unlocked,
  unlockWith,
  wrongCode,
} from "../../../../test/protection-helpers";

const BASE = "/v1/protection";

const state = async (account: TestAccount) => (await ask<ProtectionView>(account, "GET", BASE)).data;

const passwordless = (account: TestAccount) =>
  db.query(`UPDATE "account" SET password = NULL, providerId = 'github' WHERE userId = ?`).run(account.userId);

const age = (table: string, column: string, userId: string) =>
  db.query(`UPDATE ${table} SET ${column} = '2020-01-01T00:00:00.000Z' WHERE user_id = ?`).run(userId);

const serverCode = async (account: TestAccount) => {
  const log = spyOn(console, "log").mockImplementation(() => {});
  try {
    const sent = await ask(account, "POST", `${BASE}/setup/code`);
    const printed = log.mock.calls.flat().join("\n");
    return { sent, printed, code: printed.match(/: (\d{8}) \(/)?.[1] ?? "" };
  } finally {
    log.mockRestore();
  }
};

describe("totp", () => {
  const secret = Buffer.from("12345678901234567890");

  test("matches the RFC 6238 vectors", () => {
    const vectors = [
      [59, "287082"],
      [1111111109, "081804"],
      [1234567890, "005924"],
      [20000000000, "353130"],
    ] as const;
    for (const [seconds, code] of vectors) expect(totpCode(secret, stepAt(seconds * 1000))).toBe(code);
    expect(toBase32(secret)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  test("accepts one step to each side and never a used step", () => {
    const now = 1_111_111_109_000;
    const step = stepAt(now);
    for (const offset of [-1, 0, 1])
      expect(matchTotpStep(secret, totpCode(secret, step + offset), 0, now)).toBe(step + offset);
    for (const offset of [-2, 2]) expect(matchTotpStep(secret, totpCode(secret, step + offset), 0, now)).toBeNull();
    expect(matchTotpStep(secret, totpCode(secret, step), step, now)).toBeNull();
  });
});

describe("authenticator entry", () => {
  test("names the server in the label and in the issuer", () => {
    expect(totpUri("https://box.example.com", "ana+x@example.com", "ABCD")).toBe(
      "otpauth://totp/runelay%20(box.example.com):ana%2Bx%40example.com?secret=ABCD&issuer=runelay%20(box.example.com)&algorithm=SHA1&digits=6&period=30",
    );
  });

  test("leaves the port out and keeps a single colon in the label", () => {
    for (const [origin, name] of [
      ["http://localhost:4312", "runelay (localhost)"],
      ["http://192.168.0.10:4312", "runelay (192.168.0.10)"],
      ["http://[::1]:4312", "runelay ([--1])"],
    ] as const) {
      const uri = new URL(totpUri(origin, "ana@example.com", "ABCD"));
      expect(uri.searchParams.get("issuer")).toBe(name);
      expect(decodeURIComponent(uri.pathname).split(":")).toEqual([expect.stringContaining(name), "ana@example.com"]);
    }
  });
});

describe("pending authenticator", () => {
  let account: TestAccount;
  let token: string;

  const start = (json?: object, who = account, unlock = token) =>
    ask<TotpSetupView>(who, "POST", `${BASE}/totp`, json, unlock);
  const confirm = (secret: string, who = account, unlock = token) =>
    ask<ProtectionMethodAddedView>(who, "POST", `${BASE}/totp/confirm`, { code: codeNow(fromBase32(secret)) }, unlock);

  beforeEach(async () => {
    account = await signUp("Pending");
    token = await setupToken(account);
  });

  test("starting again returns the same key and expiry, and its code confirms", async () => {
    const first = await start();
    expect(new URL(first.data.uri).searchParams.get("issuer")).toBe("runelay (localhost)");
    await Bun.sleep(5);
    for (const json of [undefined, {}, { renew: false }]) expect((await start(json)).data).toEqual(first.data);
    token = await setupToken(account);
    expect((await start()).data).toEqual(first.data);
    expect((await confirm(first.data.secret)).status).toBe(200);
  });

  test("the pending key is never returned without the unlock", async () => {
    await start();
    for (const json of [undefined, { renew: true }]) {
      const refused = await start(json, account, "");
      expect(refused.data).toBeNull();
      expect(refused.error?.code).toBe("UNLOCK_REQUIRED");
    }
  });

  test("an expired key is replaced", async () => {
    const first = await start();
    age("user_protection", "pending_totp_expires_at", account.userId);
    expect((await confirm(first.data.secret)).error?.code).toBe("CONFLICT");
    const second = await start();
    expect(second.data.secret).not.toBe(first.data.secret);
    expect(Date.parse(second.data.expiresAt)).toBeGreaterThan(Date.now());
    expect((await confirm(second.data.secret)).status).toBe(200);
  });

  test("another session gets its own key", async () => {
    const first = await start();
    const other = await secondSession(account);
    const otherToken = await setupToken(other);
    const second = await start(undefined, other, otherToken);
    expect(second.data.secret).not.toBe(first.data.secret);
    expect((await confirm(second.data.secret, other, otherToken)).status).toBe(200);
  });

  test("asking for another key refuses the code of the old one", async () => {
    const first = await start();
    const second = await start({ renew: true });
    expect(second.data.secret).not.toBe(first.data.secret);
    expect((await start()).data).toEqual(second.data);
    expect((await confirm(first.data.secret)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await confirm(second.data.secret)).status).toBe(200);
  });

  test("a pending key that cannot be opened is replaced", async () => {
    const first = await start();
    db.query("UPDATE user_protection SET pending_totp_sealed = 'broken' WHERE user_id = ?").run(account.userId);
    const second = await start();
    expect([second.status, second.data.secret === first.data.secret]).toEqual([201, false]);
    expect((await confirm(second.data.secret)).status).toBe(200);
  });

  test("after the confirmation the next setup starts with a new key", async () => {
    const first = await start();
    const added = await confirm(first.data.secret);
    const next = await start(undefined, account, added.data.unlock?.token ?? "");
    expect(next.status).toBe(201);
    expect(next.data.secret).not.toBe(first.data.secret);
  });

  test("an unknown body is refused", async () => {
    for (const json of [{ renew: "yes" }, { other: true }])
      expect((await start(json)).error?.code).toBe("INVALID_INPUT");
  });
});

describe("signed bytes", () => {
  test("prefixes every part with its length", () => {
    const bytes = signedBytes({
      origin: "o",
      userId: "u",
      id: "c",
      nonce: "n",
      action: "approve",
      fields: [{ name: "secret", value: "é" }],
    });
    const expected = ["runelay-device-v1", "o", "u", "c", "n", "approve", "é"].map((part) => {
      const text = Buffer.from(part);
      return Buffer.concat([Buffer.from([0, 0, 0, text.length]), text]);
    });
    expect(bytes.equals(Buffer.concat(expected))).toBe(true);
  });
});

describe("first setup", () => {
  let account: TestAccount;

  beforeEach(async () => {
    account = await signUp("Protected");
  });

  test("starts with nothing set and needs the password", async () => {
    expect(await state(account)).toEqual({
      enabledAt: null,
      methods: [],
      devices: [],
      recoveryLeft: 0,
      hasPassword: true,
      setupProof: "password",
      lockedUntil: null,
    });
    const wrong = await ask(account, "POST", `${BASE}/setup/verify`, { password: "errada-errada" });
    expect([wrong.status, wrong.error?.code]).toEqual([403, "PROTECTION_PROOF_INVALID"]);
    const log = await ask(account, "POST", `${BASE}/setup/verify`, { code: "12345678" });
    expect(log.error?.code).toBe("INVALID_INPUT");
    expect((await ask(account, "POST", `${BASE}/setup/code`)).error?.code).toBe("INVALID_INPUT");
  });

  test("a cookie alone cannot add a method", async () => {
    for (const [method, path, json] of [
      ["POST", "/totp", undefined],
      ["POST", "/totp/confirm", { code: "123456" }],
      ["POST", "/challenges", { action: "enroll" }],
    ] as const)
      expect((await ask(account, method, `${BASE}${path}`, json)).error?.code).toBe("UNLOCK_REQUIRED");
    const device = newDevice();
    const added = await ask(account, "POST", `${BASE}/devices`, {
      challengeId: "none",
      signature: "AAAA",
      name: "Mac",
      platform: "macos",
      publicKey: device.publicKey,
    });
    expect(added.error?.code).toBe("UNLOCK_REQUIRED");
    expect((await state(account)).enabledAt).toBeNull();
  });

  test("turns on with the first confirmed method and shows the codes once", async () => {
    const token = await setupToken(account);
    const setup = await ask<TotpSetupView>(account, "POST", `${BASE}/totp`, undefined, token);
    expect(setup.headers.get("cache-control")).toBe("no-store");
    expect(setup.data.uri).toContain(`secret=${setup.data.secret}`);
    expect((await state(account)).enabledAt).toBeNull();
    const secret = fromBase32(setup.data.secret);
    const wrong = await ask(account, "POST", `${BASE}/totp/confirm`, { code: wrongCode(secret) }, token);
    expect(wrong.error?.code).toBe("PROTECTION_PROOF_INVALID");
    const added = await ask<{ recoveryCodes: string[] }>(
      account,
      "POST",
      `${BASE}/totp/confirm`,
      { code: codeNow(secret) },
      token,
    );
    expect(added.data.recoveryCodes).toHaveLength(10);
    expect(new Set(added.data.recoveryCodes).size).toBe(10);
    expect(await state(account)).toMatchObject({ methods: ["totp"], recoveryLeft: 10, enabledAt: expect.any(String) });
    const stored = db
      .query<{ sealed: string }, [string]>("SELECT totp_sealed AS sealed FROM user_protection WHERE user_id = ?")
      .get(account.userId);
    expect(stored?.sealed).not.toContain(setup.data.secret);
    expect(JSON.stringify(db.query("SELECT * FROM recovery_codes").all())).not.toContain(added.data.recoveryCodes[0]);
    const reused = await ask(account, "POST", `${BASE}/totp`, undefined, token);
    expect(reused.error?.code).toBe("UNLOCK_REQUIRED");
  });

  test("the setup token only works in the session that proved the password", async () => {
    const token = await setupToken(account);
    const other = await secondSession(account);
    expect((await ask(other, "POST", `${BASE}/totp`, undefined, token)).error?.code).toBe("UNLOCK_REQUIRED");
    age("protection_unlocks", "expires_at", account.userId);
    expect((await ask(account, "POST", `${BASE}/totp`, undefined, token)).error?.code).toBe("UNLOCK_REQUIRED");
  });

  test("a second setup is refused once enabled, even with the right password", async () => {
    const guarded = await protect(account);
    const again = await ask(guarded, "POST", `${BASE}/setup/verify`, { password: PASSWORD });
    expect([again.status, again.error?.code]).toEqual([409, "CONFLICT"]);
    db.query("UPDATE user_protection SET totp_sealed = NULL WHERE user_id = ?").run(guarded.userId);
    expect((await ask(guarded, "POST", `${BASE}/setup/verify`, { password: PASSWORD })).error?.code).toBe("CONFLICT");
  });

  test("an account without password uses the code from the server log", async () => {
    passwordless(account);
    expect((await state(account)).setupProof).toBe("log");
    const byPassword = await ask(account, "POST", `${BASE}/setup/verify`, { password: PASSWORD });
    expect(byPassword.error?.code).toBe("INVALID_INPUT");
    const { sent, code, printed } = await serverCode(account);
    expect(sent.status).toBe(201);
    expect(JSON.stringify(sent.data)).not.toContain(code);
    expect(printed).toContain(account.email);
    expect((await ask(account, "POST", `${BASE}/setup/code`)).error?.code).toBe("RATE_LIMITED");
    const verified = await ask<ProtectionTokenView>(account, "POST", `${BASE}/setup/verify`, { code });
    expect(verified.status).toBe(200);
    expect((await ask(account, "POST", `${BASE}/setup/verify`, { code })).error?.code).toBe("PROTECTION_PROOF_INVALID");
  });

  test("the server code expires and stops after five attempts", async () => {
    passwordless(account);
    const first = await serverCode(account);
    age("protection_setup_codes", "expires_at", account.userId);
    const expired = await ask(account, "POST", `${BASE}/setup/verify`, { code: first.code });
    expect(expired.error?.code).toBe("PROTECTION_PROOF_INVALID");
    age("protection_setup_codes", "created_at", account.userId);
    const { code } = await serverCode(account);
    db.query("UPDATE protection_setup_codes SET attempts = 5 WHERE user_id = ?").run(account.userId);
    const spent = await ask(account, "POST", `${BASE}/setup/verify`, { code });
    expect(spent.error?.code).toBe("PROTECTION_PROOF_INVALID");
  });
});

describe("unlock", () => {
  let account: Guarded;

  beforeEach(async () => {
    account = await protect(await signUp("Unlocker"));
  });

  const works = async (who: TestAccount, token: string) =>
    (await ask<RecoveryCodesView>(who, "POST", `${BASE}/recovery-codes`, undefined, token)).error?.code ?? "ok";

  test("an unused token expires after ten minutes, and the same step never works twice", async () => {
    const replay = await unlockWith(account, codeNow(account.secret));
    expect(replay.error?.code).toBe("PROTECTION_PROOF_INVALID");
    const next = await unlockWith(account, codeNow(account.secret, 1));
    expect(next.status).toBe(200);
    expect(Date.parse(next.data.expiresAt) - Date.now()).toBeLessThanOrEqual(10 * 60_000);
    expect((await unlockWith(account, codeNow(account.secret, 1))).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const stored = db.query<{ hash: string }, [string]>(
      "SELECT token_hash AS hash FROM protection_unlocks WHERE user_id = ?",
    );
    const hashes = stored.all(account.userId);
    expect(hashes).toContainEqual({ hash: sha256(next.data.token) });
    expect(JSON.stringify(hashes)).not.toContain(next.data.token);
  });

  test("the token is bound to its user and session, expires and can be locked", async () => {
    const token = await unlocked(account);
    expect(await works(await secondSession(account), token)).toBe("UNLOCK_REQUIRED");
    expect(await works(await protect(await signUp("Other")), token)).toBe("UNLOCK_REQUIRED");
    expect(await works(account, "")).toBe("UNLOCK_REQUIRED");
    expect(await works(account, `${token}x`)).toBe("UNLOCK_REQUIRED");
    expect(await works(account, token)).toBe("ok");
    expect(await works(account, token)).toBe("UNLOCK_REQUIRED");
    const unused = await unlocked(account);
    age("protection_unlocks", "expires_at", account.userId);
    expect(await works(account, unused)).toBe("UNLOCK_REQUIRED");
    const again = await unlocked(account);
    expect((await ask(account, "POST", `${BASE}/lock`)).status).toBe(200);
    expect(await works(account, again)).toBe("UNLOCK_REQUIRED");
  });

  test("five wrong codes lock the user for fifteen minutes", async () => {
    forgetTotpStep(account.userId);
    for (let attempt = 0; attempt < 4; attempt += 1)
      expect((await unlockWith(account, wrongCode(account.secret))).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const recovery = await ask(account, "POST", `${BASE}/recover`, { code: "WRONG-CODE" });
    expect(recovery.error?.code).toBe("PROTECTION_PROOF_INVALID");
    const locked = await unlockWith(account, codeNow(account.secret));
    expect([locked.status, locked.error?.code]).toEqual([429, "PROTECTION_LOCKED"]);
    const other = await secondSession(account);
    const recover = await ask(other, "POST", `${BASE}/recover`, { code: account.recoveryCodes[0] });
    expect(recover.error?.code).toBe("PROTECTION_LOCKED");
    const { lockedUntil } = await state(account);
    expect(Date.parse(lockedUntil ?? "") - Date.now()).toBeGreaterThan(14 * 60_000);
    age("user_protection", "locked_until", account.userId);
    expect((await unlockWith(account, codeNow(account.secret))).status).toBe(200);
  });

  test("a good code clears the failures", async () => {
    for (let round = 0; round < 2; round += 1) {
      for (let attempt = 0; attempt < 4; attempt += 1) await unlockWith(account, wrongCode(account.secret));
      await unlocked(account);
    }
    expect((await state(account)).lockedUntil).toBeNull();
  });

  const recover = (who: TestAccount, code = "") => ask<ProtectionTokenView>(who, "POST", `${BASE}/recover`, { code });

  const confirmNew = async (who: TestAccount, token: string) => {
    const setup = await ask<TotpSetupView>(who, "POST", `${BASE}/totp`, undefined, token);
    if (setup.error) return setup;
    return ask(who, "POST", `${BASE}/totp/confirm`, { code: codeNow(fromBase32(setup.data.secret)) }, token);
  };

  test("a recovery code only manages methods and is spent when one is confirmed", async () => {
    const [code] = account.recoveryCodes;
    const { token } = (await recover(account, code)).data;
    expect(await works(account, token)).toBe("UNLOCK_REQUIRED");
    expect((await ask(account, "DELETE", BASE, undefined, token)).error?.code).toBe("UNLOCK_REQUIRED");
    expect((await state(account)).recoveryLeft).toBe(10);
    expect((await confirmNew(account, token)).status).toBe(200);
    expect((await state(account)).recoveryLeft).toBe(9);
    expect((await recover(account, code)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await ask(account, "POST", `${BASE}/totp`, undefined, token)).error?.code).toBe("UNLOCK_REQUIRED");
  });

  test("finishing setup authorizes one action in this session, and adding a method later does not", async () => {
    for (const method of ["totp", "device"] as const) {
      const fresh = await signUp(`First ${method}`);
      const start = await setupToken(fresh);
      const first = method === "totp" ? await confirmNew(fresh, start) : (await enroll(fresh, start)).added;
      const { unlock, recoveryCodes } = first.data as ProtectionMethodAddedView;
      expect(recoveryCodes).toHaveLength(10);
      expect(Object.keys(unlock ?? {}).sort()).toEqual(["expiresAt", "token"]);
      const left = Date.parse(unlock?.expiresAt ?? "") - Date.now();
      expect(left).toBeGreaterThan(9 * 60_000);
      expect(left).toBeLessThanOrEqual(10 * 60_000);
      const token = unlock?.token ?? "";
      expect(await works(await secondSession(fresh), token)).toBe("UNLOCK_REQUIRED");
      const second = method === "totp" ? (await enroll(fresh, token)).added : await confirmNew(fresh, token);
      expect(second.data).toMatchObject({ recoveryCodes: null, unlock: null });
      expect(await works(fresh, token)).toBe("UNLOCK_REQUIRED");
      age("protection_unlocks", "expires_at", fresh.userId);
      expect(await works(fresh, token)).toBe("UNLOCK_REQUIRED");
    }
  });

  test("the last code still works after ten minutes without a new method", async () => {
    const [code] = account.recoveryCodes;
    const { token } = (await recover(account, code)).data;
    db.query("DELETE FROM recovery_codes WHERE user_id = ? AND hash != ?").run(
      account.userId,
      sha256((code ?? "").replaceAll("-", "")),
    );
    expect((await state(account)).recoveryLeft).toBe(1);
    expect((await ask(account, "DELETE", `${BASE}/totp`, undefined, token)).status).toBe(200);
    age("protection_unlocks", "expires_at", account.userId);
    expect((await confirmNew(account, token)).error?.code).toBe("UNLOCK_REQUIRED");
    const again = await recover(account, code);
    expect(again.status).toBe(200);
    const { added } = await enroll(account, again.data.token);
    expect(added.status).toBe(201);
    expect(await state(account)).toMatchObject({ methods: ["device"], recoveryLeft: 0 });
    expect((await recover(account, code)).error?.code).toBe("PROTECTION_PROOF_INVALID");
  });

  test("a code used twice in parallel confirms a single method", async () => {
    const other = await secondSession(account);
    const [code] = account.recoveryCodes;
    const opened = await Promise.all([recover(account, code), recover(other, code)]);
    expect(opened.map(({ status }) => status)).toEqual([200, 200]);
    const [mine, theirs] = opened.map(({ data }) => data.token);
    const added = await Promise.all([confirmNew(account, mine ?? ""), confirmNew(other, theirs ?? "")]);
    expect(added.map(({ status }) => status).sort()).toEqual([200, 403]);
    expect((await state(account)).recoveryLeft).toBe(9);
  });

  test("new recovery codes replace the old ones", async () => {
    const token = await unlocked(account);
    const opened = (await recover(account, account.recoveryCodes[2])).data.token;
    expect((await ask(account, "POST", `${BASE}/totp`, undefined, opened)).status).toBe(201);
    const renewed = await ask<RecoveryCodesView>(account, "POST", `${BASE}/recovery-codes`, undefined, token);
    expect(renewed.data.recoveryCodes).toHaveLength(10);
    expect((await ask(account, "POST", `${BASE}/totp`, undefined, opened)).error?.code).toBe("UNLOCK_REQUIRED");
    const old = await ask(account, "POST", `${BASE}/recover`, { code: account.recoveryCodes[1] });
    expect(old.error?.code).toBe("PROTECTION_PROOF_INVALID");
    const fresh = await ask(account, "POST", `${BASE}/recover`, { code: renewed.data.recoveryCodes[0]?.toLowerCase() });
    expect(fresh.status).toBe(200);
    expect(await works(account, token)).toBe("UNLOCK_REQUIRED");
  });

  test("removing the authenticator ends the tokens it opened and keeps protection on", async () => {
    const token = await unlocked(account);
    const { device } = await enroll(account, await unlocked(account));
    expect((await ask(account, "DELETE", `${BASE}/totp`)).error?.code).toBe("UNLOCK_REQUIRED");
    const removed = await ask<ProtectionView>(account, "DELETE", `${BASE}/totp`, undefined, token);
    expect(removed.data).toMatchObject({ methods: ["device"], enabledAt: expect.any(String) });
    expect(await works(account, token)).toBe("UNLOCK_REQUIRED");
    expect((await unlockWith(account, codeNow(account.secret))).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const { data } = await challengeFor(account, { action: "unlock" });
    const opened = await ask(account, "POST", `${BASE}/unlock`, { method: "device", ...signChallenge(device, data) });
    expect(opened.status).toBe(200);
  });

  test("the last way in cannot be removed without recovery codes", async () => {
    const token = await unlocked(account);
    db.query("DELETE FROM recovery_codes WHERE user_id = ?").run(account.userId);
    const refused = await ask(account, "DELETE", `${BASE}/totp`, undefined, token);
    expect(refused.error?.code).toBe("CONFLICT");
    expect((await state(account)).methods).toEqual(["totp"]);
    expect(await works(account, token)).toBe("ok");
  });

  test("turning off needs the unlock and wipes everything", async () => {
    expect((await ask(account, "DELETE", BASE)).error?.code).toBe("UNLOCK_REQUIRED");
    const off = await ask<ProtectionView>(account, "DELETE", BASE, undefined, await unlocked(account));
    expect(off.data).toMatchObject({ enabledAt: null, methods: [], recoveryLeft: 0 });
    expect((await unlockWith(account, codeNow(account.secret))).error?.code).toBe("PROTECTION_REQUIRED");
    const recover = await ask(account, "POST", `${BASE}/recover`, { code: account.recoveryCodes[0] });
    expect(recover.error?.code).toBe("PROTECTION_REQUIRED");
    expect((await ask(account, "DELETE", BASE)).error?.code).toBe("PROTECTION_REQUIRED");
    expect((await ask(account, "DELETE", `${BASE}/totp`)).error?.code).toBe("PROTECTION_REQUIRED");
  });
});

describe("devices", () => {
  let account: Guarded;

  beforeEach(async () => {
    account = await protect(await signUp("Device owner"));
  });

  const unlockBy = (who: TestAccount, proof: object) =>
    ask(who, "POST", `${BASE}/unlock`, { method: "device", ...proof });

  test("a device can be the first method", async () => {
    const fresh = await signUp("Device first");
    const { added } = await enroll(fresh, await setupToken(fresh));
    expect(added.status).toBe(201);
    expect(added.data.recoveryCodes).toHaveLength(10);
    expect(added.data.protection).toMatchObject({ methods: ["device"], enabledAt: expect.any(String) });
  });

  test("refuses bad keys, repeated devices and a signature from another key", async () => {
    const token = await unlocked(account);
    const { device } = await enroll(account, await unlocked(account));
    expect((await enroll(account, await unlocked(account), device)).added.error?.code).toBe("ALREADY_EXISTS");
    const { data } = await challengeFor(account, { action: "enroll" }, token);
    const base = { ...signChallenge(newDevice(), data), name: "Mac", platform: "macos" };
    const add = (publicKey: string) => ask(account, "POST", `${BASE}/devices`, { ...base, publicKey }, token);
    expect((await add(newDevice().publicKey)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await add(Buffer.alloc(65, 4).toString("base64"))).error?.code).toBe("INVALID_INPUT");
    expect((await add("AAAA")).error?.code).toBe("INVALID_INPUT");
  });

  test("a challenge is single use, bound to its session and action, and expires", async () => {
    const token = await unlocked(account);
    const { device } = await enroll(account, token);
    const other = await secondSession(account);
    const { data } = await challengeFor(account, { action: "unlock" });
    const proof = signChallenge(device, data);
    expect((await unlockBy(other, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    expect((await unlockBy(account, proof)).status).toBe(200);
    expect((await unlockBy(account, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    const enrolling = await challengeFor(account, { action: "enroll" }, await unlocked(account));
    expect((await unlockBy(account, signChallenge(device, enrolling.data))).error?.code).toBe(
      "PROTECTION_PROOF_INVALID",
    );
    const late = await challengeFor(account, { action: "unlock" });
    age("protection_challenges", "expires_at", account.userId);
    expect((await unlockBy(account, signChallenge(device, late.data))).error?.code).toBe("PROTECTION_PROOF_INVALID");
  });

  test("a signature over another origin, user or nonce is refused", async () => {
    const { device } = await enroll(account, await unlocked(account));
    for (const forged of [{ origin: "https://evil.example" }, { userId: "someone" }, { nonce: "other" }]) {
      const { data } = await challengeFor(account, { action: "unlock" });
      const proof = signChallenge(device, { ...data, ...forged } as ProtectionChallengeView);
      expect((await unlockBy(account, proof)).error?.code).toBe("PROTECTION_PROOF_INVALID");
    }
  });

  test("a revoked device and its tokens stop working", async () => {
    const token = await unlocked(account);
    const { device, added } = await enroll(account, token);
    const id = added.data.protection.devices[0]?.id ?? "";
    const { data } = await challengeFor(account, { action: "unlock" });
    const opened = await ask<ProtectionTokenView>(account, "POST", `${BASE}/unlock`, {
      method: "device",
      ...signChallenge(device, data),
    });
    expect((await ask(account, "DELETE", `${BASE}/devices/${id}`)).error?.code).toBe("UNLOCK_REQUIRED");
    const stranger = await protect(await signUp("Stranger"));
    const foreign = await ask(stranger, "DELETE", `${BASE}/devices/${id}`, undefined, await unlocked(stranger));
    expect([foreign.status, foreign.error?.code]).toEqual([404, "PROTECTION_DEVICE_NOT_FOUND"]);
    expect((await ask(account, "DELETE", `${BASE}/devices/${id}`, undefined, await unlocked(account))).status).toBe(
      200,
    );
    const after = await ask(account, "POST", `${BASE}/recovery-codes`, undefined, opened.data.token);
    expect(after.error?.code).toBe("UNLOCK_REQUIRED");
    const next = await challengeFor(account, { action: "unlock" });
    expect((await unlockBy(account, signChallenge(device, next.data))).error?.code).toBe("PROTECTION_PROOF_INVALID");
  });
});

describe("sessions and access", () => {
  test("lists where the user is signed in, without tokens, and signs the others out", async () => {
    const account = await protect(await signUp("Sessions"));
    const other = await secondSession(account);
    const third = await secondSession(account);
    const token = await unlocked(other);
    const listed = await ask<{ items: AccountSessionView[] }>(account, "GET", `${BASE}/sessions`);
    expect(listed.data.items).toHaveLength(3);
    expect(listed.data.items.filter(({ current }) => current)).toHaveLength(1);
    const tokens = db.query<{ token: string }, [string]>(`SELECT token FROM "session" WHERE userId = ?`);
    for (const row of tokens.all(account.userId)) expect(JSON.stringify(listed.data)).not.toContain(row.token);
    const thirdView = await ask<{ items: AccountSessionView[] }>(third, "GET", `${BASE}/sessions`);
    const thirdId = thirdView.data.items.find(({ current }) => current)?.id;
    const stranger = await signUp("Stranger");
    expect((await ask(stranger, "DELETE", `${BASE}/sessions/${thirdId}`)).error?.code).toBe("SESSION_NOT_FOUND");
    expect((await ask(account, "DELETE", `${BASE}/sessions/${thirdId}`)).status).toBe(200);
    expect((await ask(third, "GET", BASE)).status).toBe(401);
    expect((await ask(account, "DELETE", `${BASE}/sessions`)).data).toEqual({ signedOut: 1 });
    expect((await ask(other, "GET", BASE, undefined, token)).status).toBe(401);
  });

  test("signing out ends the unlock", async () => {
    const account = await protect(await signUp("Leaver"));
    const token = await unlocked(account);
    await call("/v1/auth/sign-out", { method: "POST", cookie: account.cookie, json: {} });
    const response = await ask(account, "POST", `${BASE}/recovery-codes`, undefined, token);
    expect(response.status).toBe(401);
  });

  test("the routes that return session tokens are gone", async () => {
    const account = await signUp("Tokens");
    expect((await call("/v1/auth/list-sessions", { cookie: account.cookie })).status).toBe(404);
    const revoke = await call("/v1/auth/revoke-session", { method: "POST", cookie: account.cookie, json: {} });
    expect(revoke.status).toBe(404);
  });

  test("API keys, strangers and other origins are refused on every route", async () => {
    const account = await signUp("Keys");
    const { key } = await createApiKey(account);
    const routes = [
      ["GET", ""],
      ["GET", "/sessions"],
      ["DELETE", "/sessions"],
      ["DELETE", "/sessions/x"],
      ["POST", "/setup/code"],
      ["POST", "/setup/verify"],
      ["POST", "/totp"],
      ["POST", "/totp/confirm"],
      ["DELETE", "/totp"],
      ["POST", "/devices"],
      ["DELETE", "/devices/x"],
      ["POST", "/recovery-codes"],
      ["POST", "/unlock"],
      ["POST", "/lock"],
      ["POST", "/recover"],
      ["POST", "/challenges"],
      ["DELETE", ""],
    ] as const;
    const { app } = await import("@/app");
    for (const [method, path] of routes) {
      const json = method === "POST" ? {} : undefined;
      expect((await call(`${BASE}${path}`, { method, bearer: key, json })).status).toBe(403);
      expect((await call(`${BASE}${path}`, { method, bearer: key, cookie: account.cookie, json })).status).toBe(403);
      expect((await call(`${BASE}${path}`, { method, json })).status).toBe(401);
      if (method === "GET") continue;
      const foreign = await app.request(`${BASE}${path}`, {
        method,
        headers: { cookie: account.cookie, origin: "https://evil.example", "content-type": "application/json" },
        body: json && JSON.stringify(json),
      });
      expect(foreign.status).toBe(403);
    }
  });

  test("a login never links to an unverified protected user, and deleting the user wipes the protection", async () => {
    const context = await auth.$context;
    const rows = (userId: string) =>
      ["user_protection", "recovery_codes", "user_devices"].map(
        (table) => db.query(`SELECT 1 FROM ${table} WHERE user_id = ?`).all(userId).length,
      );
    const link = (userId: string) =>
      context.internalAdapter.createAccount({ userId, providerId: "github", accountId: crypto.randomUUID() });
    const linked = await protect(await signUp("Linked"));
    expect(await link(linked.userId)).toBeNull();
    expect(rows(linked.userId)).toEqual([1, 10, 0]);
    expect(db.query(`SELECT providerId FROM "account" WHERE userId = ?`).all(linked.userId)).toEqual([
      { providerId: "credential" },
    ]);
    expect(await link((await signUp("Open")).userId)).not.toBeNull();
    const verified = await protect(await signUp("Verified"));
    db.query(`UPDATE "user" SET emailVerified = 1 WHERE id = ?`).run(verified.userId);
    await link(verified.userId);
    expect(rows(verified.userId)).toEqual([1, 10, 0]);
    await context.internalAdapter.deleteUser(verified.userId);
    expect(rows(verified.userId)).toEqual([0, 0, 0]);
  });
});

test("an unlock challenge is only issued to a protected account", async () => {
  const account = await signUp("Unprotected");
  const count = () =>
    db
      .query<{ total: number }, [string]>("SELECT COUNT(*) AS total FROM protection_challenges WHERE user_id = ?")
      .get(account.userId)?.total;
  const refused = await challengeFor(account, { action: "unlock" });
  expect(refused.error?.code).toBe("PROTECTION_REQUIRED");
  expect(count()).toBe(0);
  await protect(account);
  expect((await challengeFor(account, { action: "unlock" })).status).toBe(201);
});
