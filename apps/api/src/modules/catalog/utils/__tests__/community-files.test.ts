import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readCommunityFiles, readRegularFile } from "@/modules/catalog/utils/community-files";

test("reads regular files, skips .gitkeep and never follows links or directories", () => {
  const directory = mkdtempSync(join(tmpdir(), "runelay-community-"));
  writeFileSync(join(directory, ".gitkeep"), "");
  writeFileSync(join(directory, "acme.json"), "{}");
  writeFileSync(join(directory, "secret.txt"), "secret");
  symlinkSync(join(directory, "secret.txt"), join(directory, "link.json"));
  mkdirSync(join(directory, "nested.json"));
  const files = readCommunityFiles(directory).sort((a, b) => a.name.localeCompare(b.name));
  expect(files).toEqual([
    { name: "acme.json", content: "{}" },
    { name: "link.json", content: null },
    { name: "nested.json", content: null },
    { name: "secret.txt", content: "secret" },
  ]);
});

test("returns nothing for a missing directory or file", () => {
  const directory = mkdtempSync(join(tmpdir(), "runelay-community-"));
  expect(readCommunityFiles(join(directory, "missing"))).toEqual([]);
  writeFileSync(join(directory, "file"), "x");
  expect(readCommunityFiles(join(directory, "file"))).toEqual([]);
  expect(readRegularFile(join(directory, "missing.json"))).toBeNull();
});
