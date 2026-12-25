import { expect, spyOn, test } from "bun:test";
import { createSecretShareSchema, type SharePayload } from "@runelay/shared";
import { canShare, openShare, parseShareLink, sealShare, shareAccess, shareLink } from "@runelay/shared/share-crypto";

const CARD: SharePayload = {
  name: "corporate-card",
  type: "card",
  fields: [
    { name: "cardholder", value: "Ana Júlia 🙂" },
    { name: "number", value: "5442000000006275" },
  ],
};

test("what one browser seals another opens with only the link", async () => {
  expect(canShare()).toBe(true);
  for (const payload of [CARD, { name: "token", type: "key", value: "línea\n1" } satisfies SharePayload]) {
    const sealed = await sealShare(payload);
    const { key, ...sent } = sealed;
    expect(createSecretShareSchema.safeParse(sent).success).toBe(true);
    const link = new URL(shareLink("https://box.example", sealed));
    const parsed = parseShareLink(link);
    expect(parsed).toEqual({ id: sealed.id, key });
    if (parsed) expect(await openShare(parsed, sealed)).toEqual(payload);
  }
});

test("nothing that goes to the server carries the key, the access, the name or a value", async () => {
  const requests = spyOn(globalThis, "fetch");
  const { key, ...sent } = await sealShare(CARD);
  const text = JSON.stringify(sent);
  const access = await shareAccess(key);
  for (const secret of [key, access, "corporate-card", "5442000000006275", "cardholder"])
    expect(text).not.toContain(secret);
  expect(Buffer.from(sent.accessHash, "base64url").toString("hex")).toBe(
    new Bun.CryptoHasher("sha256").update(Buffer.from(access, "base64url")).digest("hex"),
  );
  const link = shareLink("https://box.example", { id: sent.id, key });
  const request = new Request(link);
  expect(new URL(request.url).pathname + new URL(request.url).search).not.toContain(key);
  expect(requests).not.toHaveBeenCalled();
  requests.mockRestore();
});

test("another key, another id or changed bytes open nothing", async () => {
  const sealed = await sealShare(CARD);
  const other = await sealShare(CARD);
  expect(other.key).not.toBe(sealed.key);
  expect(other.nonce).not.toBe(sealed.nonce);
  expect(await openShare({ id: sealed.id, key: other.key }, sealed)).toBeNull();
  expect(await openShare({ id: other.id, key: sealed.key }, sealed)).toBeNull();
  const flipped = (sealed.ciphertext.startsWith("A") ? "B" : "A") + sealed.ciphertext.slice(1);
  expect(await openShare(sealed, { ...sealed, ciphertext: flipped })).toBeNull();
});

test("the largest item still fits", async () => {
  const fields = Array.from({ length: 100 }, (_, index) => ({
    name: `${index}`.padStart(64, "f"),
    value: "\u0001".repeat(500),
  }));
  const { key: _, ...sent } = await sealShare({ name: "n".repeat(64), type: "env", fields });
  expect(createSecretShareSchema.safeParse(sent).success).toBe(true);
});

test("a broken link is not a link", () => {
  const id = "a".repeat(22);
  const key = "b".repeat(43);
  for (const [pathname, hash] of [
    [`/s/${id}`, ""],
    [`/s/${id}`, `#${key}x`],
    [`/s/${id}x`, `#${key}`],
    [`/x/${id}`, `#${key}`],
  ] as const)
    expect(parseShareLink({ pathname, hash })).toBeNull();
});

test("the derivation is fixed, so the same link opens in every client", async () => {
  const key = Buffer.alloc(32, 7).toString("base64url");
  const sealed = { ciphertext: VECTOR.ciphertext, nonce: VECTOR.nonce };
  expect(await shareAccess(key)).toBe(VECTOR.access);
  expect(await openShare({ id: VECTOR.id, key }, sealed)).toEqual({ name: "demo", type: "key", value: "abc" });
});

const VECTOR = {
  id: Buffer.alloc(16, 1).toString("base64url"),
  access: "Sy6ZFP7Q7cUTEVfuIxlXDfgoKK6ibker4YkyK0WSgUU",
  nonce: Buffer.alloc(12, 2).toString("base64url"),
  ciphertext: "koOrZH7ivCN0Fc0er6alKAzlb9grol2tgwc_6NmaXuhfyRe37LtDTEO1gpbWJfgTbWwt3vDJLQpc3Q",
};
