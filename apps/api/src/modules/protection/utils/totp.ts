import { createHmac, timingSafeEqual } from "node:crypto";
import { TOTP } from "@/modules/protection/constants/protection.constants";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const toBase32 = (bytes: Buffer) => {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((chunk) => BASE32[Number.parseInt(chunk.padEnd(5, "0"), 2)]).join("");
};

export const stepAt = (now: number) => Math.floor(now / TOTP.periodMs);

export const totpCode = (secret: Buffer, step: number) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", secret).update(counter).digest();
  const offset = digest.readUInt8(digest.length - 1) & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** TOTP.digits;
  return value.toString().padStart(TOTP.digits, "0");
};

export const sameText = (left: string, right: string) => {
  const [a, b] = [Buffer.from(left), Buffer.from(right)];
  return a.length === b.length && timingSafeEqual(a, b);
};

export const matchTotpStep = (secret: Buffer, code: string, lastStep: number, now = Date.now()): number | null => {
  const current = stepAt(now);
  let matched: number | null = null;
  for (let step = current - TOTP.window; step <= current + TOTP.window; step += 1) {
    const equal = sameText(totpCode(secret, step), code);
    if (equal && step > lastStep) matched ??= step;
  }
  return matched;
};

export const totpUri = (origin: string, account: string, secret: string) => {
  const issuer = encodeURIComponent(`${TOTP.issuer} (${new URL(origin).hostname.replaceAll(":", "-")})`);
  const params = `secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=${TOTP.digits}&period=${TOTP.periodMs / 1_000}`;
  return `otpauth://totp/${issuer}:${encodeURIComponent(account)}?${params}`;
};
