import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const openRequest = async (needsSetup) => {
  const userData = mkdtempSync(join(tmpdir(), "runelay-hidden-start-"));
  try {
    const child = Bun.spawn([process.execPath, "test", "./tests/fixtures/hidden-start.js"], {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, HOME: userData, RUNELAY_HOME: userData, TEST_USER_DATA: userData, TEST_NEEDS_SETUP: String(needsSetup) },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [output, code] = await Promise.all([new Response(child.stderr).text(), child.exited]);
    return code === 0 ? "ok" : output;
  } finally {
    rmSync(userData, { recursive: true, force: true });
  }
};

test("after a hidden start, a requested page opens instead of the home page", async () => {
  expect(await openRequest(false)).toBe("ok");
}, 20_000);

test("after a hidden start, the first-run setup still comes before a requested page", async () => {
  expect(await openRequest(true)).toBe("ok");
}, 20_000);
