import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");

test("Docker compiles the server with the same flags as the desktop build", () => {
  const docker = readFileSync(join(root, "Dockerfile"), "utf8").match(/bun build (--compile[^\n]*)/)?.[1] ?? "";
  const desktop = readFileSync(join(root, "desktop", "scripts", "build-server.js"), "utf8");
  const flags = [...desktop.matchAll(/^\s+"(--(?!outfile)[^"]+)",$/gm)].map((match) => match[1]);
  expect(flags).toContain("--bytecode");
  expect(docker.split(" ").filter((part) => part.startsWith("--") && part !== "--outfile")).toEqual(flags);
});
