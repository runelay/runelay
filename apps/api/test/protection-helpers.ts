import { createHash, generateKeyPairSync, type KeyObject, sign } from "node:crypto";
import {
  type ProtectionChallengeView,
  type ProtectionMethodAddedView,
  type ProtectionTokenView,
  type TotpSetupView,
  UNLOCK_HEADER,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { signedBytes } from "@/modules/protection/utils/device-signature";
import { stepAt, totpCode } from "@/modules/protection/utils/totp";
import { PASSWORD, signIn } from "./auth-helpers";
import { body, call, type TestAccount } from "./helpers";
import { cookieOf } from "./team-helpers";

export type Guarded = TestAccount & { secret: Buffer; recoveryCodes: string[] };

export type Device = { publicKey: string; privateKey: KeyObject };

export const ask = async <T = unknown>(
  account: TestAccount,
  method: string,
  path: string,
  json?: unknown,
  token?: string,
  headers: Record<string, string> = {},
) => {
  const response = await call(path, {
    method,
    cookie: account.cookie,
    json,
    headers: { ...headers, ...(token ? { [UNLOCK_HEADER]: token } : {}) },
  });
  return { status: response.status, headers: response.headers, ...(await body<T>(response)) };
};

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const fromBase32 = (text: string) => {
  const bits = [...text].map((letter) => BASE32.indexOf(letter).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
};

export const codeNow = (secret: Buffer, offset = 0) => totpCode(secret, stepAt(Date.now()) + offset);

export const wrongCode = (secret: Buffer) => {
  const valid = [-2, -1, 0, 1, 2].map((offset) => codeNow(secret, offset));
  return ["000000", "111111", "222222", "333333", "444444", "555555"].find((code) => !valid.includes(code)) ?? "";
};

export const forgetTotpStep = (userId: string) =>
  db.query("UPDATE user_protection SET totp_last_step = 0 WHERE user_id = ?").run(userId);

export const setupToken = async (account: TestAccount) =>
  (await ask<ProtectionTokenView>(account, "POST", "/v1/protection/setup/verify", { password: PASSWORD })).data.token;

export const protect = async (account: TestAccount): Promise<Guarded> => {
  const token = await setupToken(account);
  const setup = await ask<TotpSetupView>(account, "POST", "/v1/protection/totp", undefined, token);
  const secret = fromBase32(setup.data.secret);
  const added = await ask<ProtectionMethodAddedView>(
    account,
    "POST",
    "/v1/protection/totp/confirm",
    { code: codeNow(secret) },
    token,
  );
  if (added.status !== 200) throw new Error(`protect failed: ${added.error?.code}`);
  return { ...account, secret, recoveryCodes: added.data.recoveryCodes ?? [] };
};

export const unlockWith = (account: TestAccount, code: string) =>
  ask<ProtectionTokenView>(account, "POST", "/v1/protection/unlock", { method: "totp", code });

export const unlocked = async (account: Guarded) => {
  forgetTotpStep(account.userId);
  const { data, error } = await unlockWith(account, codeNow(account.secret));
  if (error) throw new Error(`unlock failed: ${error.code}`);
  return data.token;
};

export const secondSession = async <T extends TestAccount>(account: T): Promise<T> => ({
  ...account,
  cookie: cookieOf(await signIn(account.email)),
});

export const newDevice = (): Device => {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { x = "", y = "" } = publicKey.export({ format: "jwk" });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]);
  return { publicKey: point.toString("base64"), privateKey };
};

export const signChallenge = ({ privateKey }: Device, challenge: ProtectionChallengeView) => ({
  challengeId: challenge.id,
  signature: sign("sha256", signedBytes(challenge), privateKey).toString("base64"),
});

export const challengeFor = (account: TestAccount, json: Record<string, string>, token?: string) =>
  ask<ProtectionChallengeView>(account, "POST", "/v1/protection/challenges", json, token);

export const enroll = async (account: TestAccount, token: string, device = newDevice()) => {
  const { data } = await challengeFor(account, { action: "enroll" }, token);
  const added = await ask<ProtectionMethodAddedView>(
    account,
    "POST",
    "/v1/protection/devices",
    { ...signChallenge(device, data), name: "Mac", platform: "macos", publicKey: device.publicKey },
    token,
  );
  return { device, added };
};

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
