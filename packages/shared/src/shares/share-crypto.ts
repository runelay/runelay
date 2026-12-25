import { SHARE_PAYLOADS, shareIdSchema, shareSecretSchema } from "./share.schema";
import type { ShareKind, SharePayload } from "./share.types";

const FORMAT = "runelay-share:v1";
const SHARE_PATH = /^\/s\/([^/]+)\/?$/;

type Bytes = Uint8Array<ArrayBuffer>;

export interface ShareKey {
  id: string;
  key: string;
}

export interface SealedShare extends ShareKey {
  ciphertext: string;
  nonce: string;
  accessHash: string;
}

const utf8 = (text: string): Bytes => new Uint8Array(new TextEncoder().encode(text));

const encode = (bytes: Bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};

const decode = (text: string): Bytes =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));

const random = (length: number): Bytes => crypto.getRandomValues(new Uint8Array(length));

const hkdf = (purpose: "enc" | "access") => ({
  name: "HKDF",
  hash: "SHA-256",
  salt: new Uint8Array(0),
  info: utf8(`${FORMAT}:${purpose}`),
});

const importKey = (key: string) =>
  crypto.subtle.importKey("raw", decode(key), "HKDF", false, ["deriveKey", "deriveBits"]);

const encryptionKey = async (key: string) =>
  crypto.subtle.deriveKey(hkdf("enc"), await importKey(key), { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);

const accessBytes = async (key: string): Promise<Bytes> =>
  new Uint8Array(await crypto.subtle.deriveBits(hkdf("access"), await importKey(key), 256));

const cipher = (kind: ShareKind, id: string, nonce: Bytes) => ({
  name: "AES-GCM",
  iv: nonce,
  additionalData: utf8(`${FORMAT}:${kind}:${id}`),
});

export const canShare = () => typeof crypto !== "undefined" && crypto.subtle !== undefined;

export const sealShare = async <Kind extends ShareKind>(
  kind: Kind,
  payload: SharePayload<Kind>,
): Promise<SealedShare> => {
  const id = encode(random(16));
  const key = encode(random(32));
  const nonce = random(12);
  const sealed = await crypto.subtle.encrypt(
    cipher(kind, id, nonce),
    await encryptionKey(key),
    utf8(JSON.stringify(SHARE_PAYLOADS[kind].parse(payload))),
  );
  const hash = await crypto.subtle.digest("SHA-256", await accessBytes(key));
  return {
    id,
    key,
    ciphertext: encode(new Uint8Array(sealed)),
    nonce: encode(nonce),
    accessHash: encode(new Uint8Array(hash)),
  };
};

export const shareAccess = async (key: string) => encode(await accessBytes(key));

export const openShare = async <Kind extends ShareKind>(
  { id, key }: ShareKey,
  kind: Kind,
  { ciphertext, nonce }: { ciphertext: string; nonce: string },
): Promise<SharePayload<Kind> | null> => {
  try {
    const opened = await crypto.subtle.decrypt(
      cipher(kind, id, decode(nonce)),
      await encryptionKey(key),
      decode(ciphertext),
    );
    return SHARE_PAYLOADS[kind].parse(JSON.parse(new TextDecoder().decode(opened))) as SharePayload<Kind>;
  } catch {
    return null;
  }
};

export const shareLink = (origin: string, { id, key }: ShareKey) => `${origin}/s/${id}#${key}`;

export const parseShareLink = ({ pathname, hash }: { pathname: string; hash: string }): ShareKey | null => {
  const id = SHARE_PATH.exec(pathname)?.[1];
  const key = hash.slice(1);
  return shareIdSchema.safeParse(id).success && shareSecretSchema.safeParse(key).success
    ? { id: id as string, key }
    : null;
};
