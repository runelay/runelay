import { expect, test } from "bun:test";
import {
  createMemorySchema,
  createSecretSchema,
  createSkillSchema,
  type ShareKind,
  type SharePayload,
} from "@runelay/shared";
import { openShare, sealShare, shareAccess } from "@runelay/shared/share-crypto";
import { importedItem } from "@runelay/shared/share-import";
import { findCredentials, findHiddenCharacters } from "@runelay/shared/share-review";

const LINK = {
  id: Buffer.alloc(16, 9).toString("base64url"),
  key: Buffer.alloc(32, 5).toString("base64url"),
};

const text = (value: string) => new Uint8Array(new TextEncoder().encode(value));

const hostile = async <Kind extends ShareKind>(kind: Kind, plain: string) => {
  const raw = await crypto.subtle.importKey("raw", Buffer.from(LINK.key, "base64url"), "HKDF", false, ["deriveKey"]);
  const derive = {
    name: "HKDF",
    hash: "SHA-256",
    salt: new Uint8Array(0),
    info: text("runelay-share:v1:enc"),
  };
  const key = await crypto.subtle.deriveKey(derive, raw, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = new Uint8Array(12);
  const additionalData = text(`runelay-share:v1:${kind}:${LINK.id}`);
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, text(plain));
  const sealed = {
    ciphertext: Buffer.from(bytes).toString("base64url"),
    nonce: Buffer.from(iv).toString("base64url"),
  };
  return openShare(LINK, kind, sealed);
};

const SKILL: SharePayload<"skill"> = { name: "S", description: "", body: "b", files: [] };
const MEMORY: SharePayload<"memory"> = { name: "M", description: "", type: "project", body: "b" };

test("a hostile skill does not open", async () => {
  const withFiles = (...paths: string[]) =>
    hostile("skill", JSON.stringify({ ...SKILL, files: paths.map((path) => ({ path, content: "x" })) }));
  expect(await withFiles("docs/a.md")).not.toBeNull();
  for (const paths of [
    ["../a.md"],
    ["docs/../../a.md"],
    ["/etc/passwd"],
    ["a\\b.md"],
    ["SKILL.md"],
    ["skill.MD"],
    ["SKI\u200BLL.md"],
    ["SKILL.md."],
    ["./SKILL.md"],
    ["a.md", "a.md"],
    ["a.md", "A.md"],
    ["a.md", "a\u200B.md"],
  ])
    expect([paths, await withFiles(...paths)]).toEqual([paths, null]);
});

test("a wrong kind, a broken shape or a huge text does not open", async () => {
  expect(await hostile("skill", JSON.stringify(MEMORY))).toBeNull();
  expect(await hostile("memory", JSON.stringify(SKILL))).toBeNull();
  expect(await hostile("memory", "not json")).toBeNull();
  expect(await hostile("memory", JSON.stringify({ ...MEMORY, body: "x".repeat(100_001) }))).toBeNull();
  expect(await hostile("skill", JSON.stringify({ ...SKILL, body: "x".repeat(200_001) }))).toBeNull();
  expect(
    await hostile("skill", JSON.stringify({ ...SKILL, files: Array(201).fill({ path: "a", content: "" }) })),
  ).toBeNull();
});

test("what the sender adds never reaches the create body", async () => {
  const extra = {
    slug: "taken",
    pinned: true,
    visibility: "shared",
    folderId: "folder",
    ownerId: "x",
    receivedFrom: "trusted.example",
    vaultId: "vault",
    apiKeyIds: ["key"],
    approval: "never",
  };
  const memory = await hostile("memory", JSON.stringify({ ...MEMORY, ...extra }));
  expect(memory).toEqual(MEMORY);
  const options = { host: "real.example" };
  const [first, second, third] = [
    memory && importedItem("memory", memory, options),
    importedItem("skill", { ...SKILL, ...extra }, options),
    importedItem("secret", { name: "k", type: "key", value: "v", ...extra }, options),
  ];
  expect(createMemorySchema.parse(first)).toMatchObject({ slug: "m", pinned: false, visibility: "private" });
  expect(createSkillSchema.parse(second)).toMatchObject({ slug: "s", visibility: "private" });
  expect(createSecretSchema.parse(third)).toMatchObject({ vaultId: null, apiKeyIds: [], approval: "hour" });
  for (const item of [first, second, third]) expect(item?.receivedFrom).toBe("real.example");
});

test("free names are valid for any name and attempt", () => {
  const slugOf = (name: string, attempt?: number) =>
    importedItem("memory", { ...MEMORY, name }, { host: "x.y", attempt }).slug;
  expect([slugOf("Olá, Mundo!"), slugOf("Olá, Mundo!", 3), slugOf("記憶"), slugOf("---", 2)]).toEqual([
    "ola-mundo",
    "ola-mundo-3",
    "memory",
    "memory-2",
  ]);
  const long = importedItem("memory", { ...MEMORY, name: "ab ".repeat(66) }, { host: "x.y", attempt: 12 });
  expect(createMemorySchema.safeParse(long).success).toBe(true);
  expect(long.slug).toEndWith("-12");
});

test("a memory and a skill never open with the access of the server alone", async () => {
  const sealed = await sealShare("memory", MEMORY);
  expect(await openShare({ id: sealed.id, key: await shareAccess(sealed.key) }, "memory", sealed)).toBeNull();
});

test("credentials are found with their line and ordinary text is not", () => {
  const found = findCredentials(
    [
      "first line",
      "postgres://app:hunter22@db.example/prod",
      "-----BEGIN OPENSSH PRIVATE KEY-----",
      `token ghp_${"a1".repeat(18)}`,
      "password = correcthorse",
      '"api_key": "abcdef123456"',
      `Authorization: Bearer ${"ab12".repeat(8)}`,
    ].join("\r\n"),
  );
  expect(found).toEqual([
    { kind: "urlPassword", line: 2 },
    { kind: "privateKey", line: 3 },
    { kind: "token", line: 4 },
    { kind: "password", line: 5 },
    { kind: "password", line: 6 },
    { kind: "token", line: 7 },
  ]);
  expect(
    findCredentials("See https://example.com/a:b and [[token-rule]].\nThe password is in the vault.\ntoken: <yours>"),
  ).toEqual([]);
});

test("invisible and bidirectional characters are found and normal writing is not", () => {
  const codes = (value: string) => findHiddenCharacters(value).map(({ code, line }) => `${line}:${code}`);
  expect(codes("ok\nab\u202Ecd\u200B\n\u{E0041}\uFEFF\u0007")).toEqual([
    "2:U+202E",
    "2:U+200B",
    "3:U+E0041",
    "3:U+FEFF",
    "3:U+0007",
  ]);
  expect(codes("pass\u200Dword \u{E0101} \uFE01")).toEqual(["1:U+200D", "1:U+E0101", "1:U+FE01"]);
  expect(codes("Olá\tmundo\r\n👩‍💻 ❤️ 👍🏽 می‌خواهم क्‍ष 漢字 <b>")).toEqual([]);
});
