import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NATIVE_TEXT } from "../native-text.js";

const openRequest = async (needsSetup, server = "local", unnamed = false, trusted = false) => {
  const userData = mkdtempSync(join(tmpdir(), "runelay-hidden-start-"));
  try {
    const child = Bun.spawn([process.execPath, "test", "./tests/fixtures/hidden-start.js"], {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, HOME: userData, XDG_CONFIG_HOME: "", RUNELAY_HOME: userData, TEST_USER_DATA: userData, TEST_NEEDS_SETUP: String(needsSetup), TEST_SERVER: server, TEST_UNNAMED: String(unnamed), TEST_TRUSTED: String(trusted) },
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

test("a trusted Mac shows a remote vault request and approves with one touch without opening the panel", async () => {
  expect(await openRequest(false, "remote", false, true)).toBe("ok");
}, 20_000);

test("after a hidden start, the first-run setup still comes before a requested page", async () => {
  expect(await openRequest(true)).toBe("ok");
}, 20_000);

test("on a remote server, a request opens there and open at login needs a native yes", async () => {
  expect(await openRequest(false, "remote")).toBe("ok");
}, 20_000);

test("while the first-run setup loads, neither the tray nor a request replaces it", async () => {
  expect(await openRequest(true, "local", true)).toBe("ok");
}, 20_000);

test.each(["local", "remote"])("on a %s server, each request without a name opens its own page", async (server) => {
  expect(await openRequest(false, server, true)).toBe("ok");
}, 20_000);

test("every language names the server that asks to open at login", () => {
  for (const { startup } of Object.values(NATIVE_TEXT)) {
    expect(startup.message("remote.example")).toContain("remote.example");
    expect(startup.detail("remote.example")).toContain("remote.example");
    expect(startup.confirm).toBeTruthy();
  }
});
