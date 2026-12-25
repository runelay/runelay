import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");
const read = (...parts) => readFileSync(join(root, ...parts), "utf8");

test("desktop and Docker start the server with the same HTTP client slots and keep a value set by the user", () => {
  const docker = read("Dockerfile").match(/^ENV .*\bBUN_CONFIG_MAX_HTTP_REQUESTS=(\d+)/m)?.[1];
  const desktop = read("desktop", "main.js").match(
    /BUN_CONFIG_MAX_HTTP_REQUESTS: process\.env\.BUN_CONFIG_MAX_HTTP_REQUESTS \|\| "(\d+)"/,
  )?.[1];
  expect(Number(docker)).toBeGreaterThan(256);
  expect(desktop).toBe(docker);
});
