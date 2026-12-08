import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const patterns = pkg.build.files;

const toRegExp = (pattern) =>
  new RegExp(
    `^${pattern
      .split(/(\*\*\/?|\*)/)
      .map((part) => {
        if (part === "**/" || part === "**") return ".*";
        if (part === "*") return "[^/]*";
        return part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("")}$`,
  );

const matchers = patterns.map(toRegExp);
const isPackaged = (file) => matchers.some((re) => re.test(file));
const rel = (abs) => relative(root, abs).split(sep).join(posix.sep);

const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const abs = join(dir, name);
    return statSync(abs).isDirectory() ? listFiles(abs) : [abs];
  });

const scriptRefs = (source) =>
  [
    ...source.matchAll(/\bimport\s+(?:[^"'`;]*?\s+from\s+)?["']([^"']+)["']/g),
    ...source.matchAll(/\bexport\s+[^"'`;]*?\s+from\s+["']([^"']+)["']/g),
    ...source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
    ...source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g),
  ].map((m) => m[1]);

const appFileRefs = (source) =>
  [...source.matchAll(/\bappFile\(\s*((?:["'][^"']+["']\s*,?\s*)+)\)/g)].map((m) =>
    [...m[1].matchAll(/["']([^"']+)["']/g)].map((p) => p[1]).join("/"),
  );

const htmlRefs = (source) =>
  [...source.matchAll(/\b(?:src|href)=["']([^"'#][^"']*)["']/g)].map((m) => m[1]).filter((ref) => !/^[a-z]+:/i.test(ref));

const collect = () => {
  const entries = [pkg.main, ...patterns.filter((p) => !p.includes("*"))]
    .map((file) => join(root, file))
    .concat(patterns.filter((p) => p.includes("*")).flatMap((p) => listFiles(join(root, p.split("/*")[0]))));
  const seen = new Set();
  const missing = [];
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!existsSync(file)) {
      missing.push(`${rel(file)} (does not exist)`);
      continue;
    }
    if (!isPackaged(rel(file))) missing.push(rel(file));
    const source = /\.(c|m)?js$|\.html$/.test(file) ? readFileSync(file, "utf8") : "";
    const refs = file.endsWith(".html")
      ? htmlRefs(source).map((ref) => join(dirname(file), ref))
      : [
          ...scriptRefs(source)
            .filter((ref) => ref.startsWith("."))
            .map((ref) => join(dirname(file), ref)),
          ...appFileRefs(source).map((ref) => join(root, ref)),
        ];
    queue.push(...refs);
  }
  return { seen, missing };
};

test("every file the packaged app loads is listed in build.files", () => {
  const { seen, missing } = collect();
  expect(seen.has(join(root, "server-guard.js"))).toBe(true);
  expect(missing).toEqual([]);
});

test("the glob matcher understands ** patterns", () => {
  expect(toRegExp("tray/**/*").test("tray/index.html")).toBe(true);
  expect(toRegExp("tray/**/*").test("tray/a/b.js")).toBe(true);
  expect(toRegExp("tray/**/*").test("chooser/index.html")).toBe(false);
  expect(toRegExp("main.js").test("mainXjs")).toBe(false);
});
