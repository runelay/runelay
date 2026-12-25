import { describe, expect, test } from "bun:test";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type ProtectionView } from "@runelay/shared";
import { app } from "@/app";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import { findPasswordHash } from "@/modules/protection/repositories/protection.repository";
import { PASSWORD, signIn } from "../../../../test/auth-helpers";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { ask, protect, secondSession, unlocked } from "../../../../test/protection-helpers";
import { cookieOf } from "../../../../test/team-helpers";

const PATH = "/v1/auth/change-password";
const NEXT = "outra-senha-456";

const change = (
  account: TestAccount,
  json: unknown = { currentPassword: PASSWORD, newPassword: NEXT },
  token?: string,
) => ask<{ signedOut: number }>(account, "POST", PATH, json, token);

const signInWith = (email: string, password: string) =>
  call("/v1/auth/sign-in/email", { method: "POST", json: { email, password } });

const isSignedIn = async (account: TestAccount) => (await call("/v1/me", { cookie: account.cookie })).status === 200;

const hasPassword = async (account: TestAccount) =>
  (await ask<ProtectionView>(account, "GET", "/v1/protection")).data.hasPassword;

const passwordless = (account: TestAccount) =>
  db.query(`UPDATE "account" SET password = NULL, providerId = 'github' WHERE userId = ?`).run(account.userId);

describe("change password", () => {
  test("replaces the password, ends every other session and keeps this one, whatever the flag says", async () => {
    const account = await signUp("Changer");
    const others = [await secondSession(account), await secondSession(account)];
    const changed = await change(account, {
      currentPassword: PASSWORD,
      newPassword: NEXT,
      revokeOtherSessions: false,
    });
    expect(changed.status).toBe(200);
    expect(changed.data).toEqual({ signedOut: others.length });
    expect(changed.headers.getSetCookie()).toHaveLength(0);
    expect(await isSignedIn(account)).toBe(true);
    for (const other of others) expect(await isSignedIn(other)).toBe(false);
    expect((await signIn(account.email)).status).toBe(401);
    expect((await signInWith(account.email, NEXT)).status).toBe(200);
  });

  test("never ends the sessions of someone else", async () => {
    const [account, neighbour] = [await signUp("Changer"), await signUp("Neighbour")];
    expect((await change(account)).status).toBe(200);
    expect(await isSignedIn(neighbour)).toBe(true);
    expect((await signIn(neighbour.email)).status).toBe(200);
  });

  test("a wrong current password changes nothing", async () => {
    const account = await signUp("Mistaken");
    const other = await secondSession(account);
    const refused = await change(account, { currentPassword: "senha-errada", newPassword: NEXT });
    expect(refused.status).toBe(403);
    expect(refused.error?.code).toBe("PASSWORD_INCORRECT");
    expect(JSON.stringify(refused.error)).not.toContain("senha-errada");
    expect(await isSignedIn(other)).toBe(true);
    expect((await signIn(account.email)).status).toBe(200);
  });

  test("a password replaced while the current one is being checked is never overwritten", async () => {
    const account = await signUp("Raced");
    const stale = findPasswordHash(account.userId);
    const winner = "senha-vencedora-789";
    expect((await change(account, { currentPassword: PASSWORD, newPassword: winner })).status).toBe(200);
    const other = { ...account, cookie: cookieOf(await signInWith(account.email, winner)) };
    const late = await withQueryFaultAsync(
      (sql) => sql.startsWith('SELECT password FROM "account"'),
      () => change(account),
      () => ({ get: () => ({ password: stale }) }),
    );
    expect(late.status).toBe(403);
    expect(late.error?.code).toBe("PASSWORD_INCORRECT");
    expect(await isSignedIn(other)).toBe(true);
    expect((await signInWith(account.email, NEXT)).status).toBe(401);
    expect((await signInWith(account.email, winner)).status).toBe(200);
  });

  test("shares the lockout of sign-in in both directions", async () => {
    const guessed = await signUp("Guessed");
    for (let index = 0; index < env.RUNELAY_LOGIN_MAX_FAILURES; index += 1)
      expect((await change(guessed, { currentPassword: "senha-errada", newPassword: NEXT })).status).toBe(403);
    const locked = await change(guessed);
    expect(locked.status).toBe(429);
    expect(locked.error?.code).toBe("LOGIN_LOCKED");
    expect(Number(locked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await signIn(guessed.email)).status).toBe(429);

    const attacked = await signUp("Attacked");
    for (let index = 0; index < env.RUNELAY_LOGIN_MAX_FAILURES; index += 1)
      expect((await signInWith(attacked.email, "senha-errada")).status).toBe(401);
    expect((await change(attacked)).error?.code).toBe("LOGIN_LOCKED");
  });

  test("parallel guesses are capped", async () => {
    const account = await signUp("Parallel");
    const answers = await Promise.all(
      Array.from({ length: 6 }, () => change(account, { currentPassword: "senha-errada", newPassword: NEXT })),
    );
    expect(answers.filter(({ status }) => status === 403)).toHaveLength(1);
    expect(answers.filter(({ status }) => status === 429)).toHaveLength(5);
  });

  test("follows the length rule of sign-up", async () => {
    const account = await signUp("Lengths");
    for (const length of [PASSWORD_MIN_LENGTH - 1, PASSWORD_MAX_LENGTH + 1]) {
      const newPassword = "a".repeat(length);
      expect((await change(account, { currentPassword: PASSWORD, newPassword })).error?.code).toBe("INVALID_INPUT");
      const signedUp = await call("/v1/auth/sign-up/email", {
        method: "POST",
        json: { email: `length-${length}@runelay.test`, password: newPassword, name: "Length" },
      });
      expect(signedUp.status).toBe(400);
    }
    expect((await signIn(account.email)).status).toBe(200);
    const newPassword = "a".repeat(PASSWORD_MIN_LENGTH);
    expect((await change(account, { currentPassword: PASSWORD, newPassword })).status).toBe(200);
  });

  test("a protected account unlocks first, and a missing unlock is not a wrong password", async () => {
    const account = await protect(await signUp("Protected"));
    const other = await secondSession(account);
    for (let index = 0; index <= env.RUNELAY_LOGIN_MAX_FAILURES; index += 1)
      expect((await change(account, { currentPassword: "senha-errada", newPassword: NEXT })).error?.code).toBe(
        "UNLOCK_REQUIRED",
      );
    expect((await change(account)).error?.code).toBe("UNLOCK_REQUIRED");
    const token = await unlocked(account);
    expect((await change(other, undefined, token)).error?.code).toBe("UNLOCK_REQUIRED");
    expect((await change(account, undefined, token)).status).toBe(200);
    expect((await signInWith(account.email, NEXT)).status).toBe(200);
  });

  test("an API key never changes it, even next to a session cookie", async () => {
    const account = await signUp("Key");
    const { key } = await createApiKey(account);
    for (const cookie of [undefined, account.cookie]) {
      const refused = await call(PATH, {
        method: "POST",
        cookie,
        headers: { authorization: `Bearer ${key}` },
        json: { currentPassword: PASSWORD, newPassword: NEXT },
      });
      expect(refused.status).toBe(403);
    }
    expect((await signIn(account.email)).status).toBe(200);
  });

  test("needs a session and the panel's own origin", async () => {
    const account = await signUp("Origin");
    const json = { currentPassword: PASSWORD, newPassword: NEXT };
    expect((await call(PATH, { method: "POST", json })).status).toBe(401);
    for (const origin of ["https://evil.example", null]) {
      const refused = await app.request(PATH, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: account.cookie, ...(origin ? { origin } : {}) },
        body: JSON.stringify(json),
      });
      expect(refused.status).toBe(403);
    }
    expect((await signIn(account.email)).status).toBe(200);
  });

  test("no other spelling of the path reaches the change", async () => {
    const account = await signUp("Spelling");
    for (const path of ["/v1/auth/change-password/", "/v1/auth/change%2Dpassword", "/v1/auth//change-password"]) {
      await ask(account, "POST", path, { currentPassword: "senha-errada", newPassword: NEXT });
      const answer = await call(path, {
        method: "POST",
        headers: { authorization: "Bearer rnl_x" },
        cookie: account.cookie,
        json: { currentPassword: PASSWORD, newPassword: NEXT },
      });
      expect(answer.ok).toBe(false);
    }
    expect((await signIn(account.email)).status).toBe(200);
  });

  test("says who has a password on this server", async () => {
    const account = await signUp("Social");
    expect(await hasPassword(account)).toBe(true);
    passwordless(account);
    expect(await hasPassword(account)).toBe(false);
    expect((await change(account)).error?.code).toBe("CONFLICT");
  });
});
