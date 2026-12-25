import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NATIVE_TEXT } from "../native-text.js";

const openRequest = async (needsSetup, server = "local") => {
  const userData = mkdtempSync(join(tmpdir(), "runelay-hidden-start-"));
  try {
    const child = Bun.spawn([process.execPath, "test", "./tests/fixtures/hidden-start.js"], {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, HOME: userData, XDG_CONFIG_HOME: "", RUNELAY_HOME: userData, TEST_USER_DATA: userData, TEST_NEEDS_SETUP: String(needsSetup), TEST_SERVER: server },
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

test("on a remote server, a request opens there and open at login needs a native yes", async () => {
  expect(await openRequest(false, "remote")).toBe("ok");
}, 20_000);

test("every language names the server that asks to open at login", () => {
  for (const { startup } of Object.values(NATIVE_TEXT)) {
    expect(startup.message("remote.example")).toContain("remote.example");
    expect(startup.detail("remote.example")).toContain("remote.example");
    expect(startup.confirm).toBeTruthy();
  }
});
