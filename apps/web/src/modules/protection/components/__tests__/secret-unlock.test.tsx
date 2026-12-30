import { afterAll, afterEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { button, click, openPanel, restoreGlobals, text, type, wait } from "@/modules/drafts/__tests__/panel-dom";
import type { DesktopUnlock } from "@/types/runelay-desktop";

const { UnlockDialog } = await import("../unlock-dialog");
const { answerPrompt, currentPrompt, forgetUnlock, isUnlocked, nameUnlockSubject, unlockTokenFor, useUnlock } =
  await import("@/modules/protection/stores/unlock.store");

const REVEAL = "/secrets/1/reveal";
const CANCELLED = { error: "cancelled", code: "cancelled" };
const confirmed = () => ({
  error: null,
  code: null,
  token: "test-only",
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
});
const codeField = () => document.querySelector<HTMLInputElement>('input[aria-label="Authenticator code"]');
const help = () => document.querySelector<HTMLAnchorElement>('a[href="/settings/security"]');
let panel: Awaited<ReturnType<typeof openPanel>>;

function Page() {
  const { prompt } = useUnlock();
  return prompt && <UnlockDialog open prompt={prompt} />;
}

const until = async (ready: () => boolean) => {
  const deadline = Date.now() + 2000;
  while (!ready() && Date.now() < deadline) await wait(10);
  expect(ready()).toBe(true);
};

const openUnlock = async (
  { device = true, code = true, path = REVEAL, locked = false } = {},
  load?: Promise<unknown>,
) => {
  const unlockWithDevice = mock(async (): Promise<DesktopUnlock> => CANCELLED);
  const verifyCode = mock(async (): Promise<unknown> => {
    throw new Error("Incorrect code");
  });
  Object.defineProperty(window, "runelayDesktop", {
    configurable: true,
    value: {
      getDeviceStatus: async () => ({ supported: !load, state: "enrolled", deviceId: "mac" }),
      unlockWithDevice,
    },
  });
  panel = await openPanel(
    Page,
    () => undefined,
    (url) => {
      if (url === "/protection/unlock") return verifyCode();
      if (url !== "/protection") throw new Error(url);
      if (load) return load;
      return {
        devices: [{ id: device ? "mac" : "other" }],
        methods: code ? ["totp"] : [],
        recoveryLeft: 2,
        lockedUntil: locked ? new Date(Date.now() + 60_000).toISOString() : null,
      };
    },
  );
  nameUnlockSubject(REVEAL, "Payroll");
  let result: Promise<string | null> | undefined;
  await act(async () => {
    result = unlockTokenFor(path);
  });
  await until(() => Boolean(load ? document.querySelector('[data-slot="skeleton"]') : help() || codeField()));
  return { result, unlockWithDevice, verifyCode };
};

afterEach(async () => {
  await panel.close();
  answerPrompt(false);
  forgetUnlock();
  Reflect.deleteProperty(window, "runelayDesktop");
});
afterAll(restoreGlobals);

test("keeps the secret name visible while loading methods and after a load error", async () => {
  const load = Promise.withResolvers<unknown>();
  await openUnlock({}, load.promise);
  const subject = () => document.querySelector('[role="dialog"] h2 + p[aria-hidden="true"]');
  expect(subject()?.textContent).toBe("Show Payroll");
  load.reject(new Error("offline"));
  await until(() => Boolean(document.querySelector('[role="alert"]')));
  expect(subject()?.textContent).toBe("Show Payroll");
  expect(button("Close").disabled).toBe(false);
});

test("discards a late Touch ID confirmation after closing the prompt", async () => {
  const { result, unlockWithDevice } = await openUnlock();
  const late = Promise.withResolvers<DesktopUnlock>();
  unlockWithDevice.mockImplementationOnce(() => late.promise);
  await click("Unlock with Touch ID");
  await until(() => unlockWithDevice.mock.calls.length === 2);
  await click("Close");
  expect(await result).toBeNull();
  late.resolve(confirmed());
  await wait();
  expect(isUnlocked()).toBe(false);
  expect(currentPrompt()).toBeNull();
});

test("discards a late code confirmation after opening help", async () => {
  const { result, verifyCode } = await openUnlock({ device: false });
  const late = Promise.withResolvers<unknown>();
  verifyCode.mockImplementationOnce(() => late.promise);
  await type(codeField(), "123456");
  await until(() => verifyCode.mock.calls.length === 1);
  await act(() => help()?.click());
  expect(await result).toBeNull();
  await until(() => panel.path() === "/settings/security");
  late.resolve(confirmed());
  await wait();
  expect(isUnlocked()).toBe(false);
  expect(currentPrompt()).toBeNull();
});

test("a cancelled prompt cannot release a different secret when its result arrives", async () => {
  const { result, unlockWithDevice } = await openUnlock();
  const late = Promise.withResolvers<DesktopUnlock>();
  unlockWithDevice.mockImplementationOnce(() => late.promise);
  await click("Unlock with Touch ID");
  await until(() => unlockWithDevice.mock.calls.length === 2);
  await click("Close");
  expect(await result).toBeNull();
  const next = "/secrets/2/reveal";
  nameUnlockSubject(next, "Expenses");
  let nextResult: Promise<string | null> | undefined;
  await act(async () => {
    nextResult = unlockTokenFor(next);
  });
  await until(() => text().includes("Show Expenses"));
  late.resolve(confirmed());
  await wait();
  expect(isUnlocked()).toBe(false);
  expect(currentPrompt()?.subject).toBe("Expenses");
  await click("Close");
  expect(await nextResult).toBeNull();
});

test("a current Touch ID confirmation releases the requested action once", async () => {
  const { result, unlockWithDevice } = await openUnlock();
  unlockWithDevice.mockImplementationOnce(async () => confirmed());
  await click("Unlock with Touch ID");
  expect(await result).toBe("test-only");
  expect(isUnlocked()).toBe(false);
  expect(currentPrompt()).toBeNull();
});

test("names the locked secret, switches methods with focus and cancels without granting access", async () => {
  const { result, unlockWithDevice } = await openUnlock();
  const dialog = document.querySelector('[role="dialog"]');
  const label = dialog?.getAttribute("aria-labelledby");
  const description = dialog?.getAttribute("aria-describedby");
  expect(document.getElementById(label ?? "")?.textContent).toBe("Secret locked");
  expect(document.getElementById(description ?? "")?.textContent).toBe("Show Payroll");
  expect(document.querySelector(".bg-background.backdrop-blur-none")).toBeTruthy();
  expect(help()?.textContent).toBe("I need help");
  expect(codeField()).toBeNull();
  expect(unlockWithDevice).toHaveBeenCalledTimes(1);
  await click("Use code");
  expect(document.activeElement).toBe(codeField());
  await type(codeField(), "123");
  await click("Use Touch ID");
  expect(document.activeElement).toBe(button("Unlock with Touch ID"));
  await click("Use code");
  expect(codeField()?.value).toBe("");
  await click("Close");
  expect(await result).toBeNull();
  expect(unlockWithDevice).toHaveBeenCalledTimes(1);
  expect(panel.requests.every((request) => request === "GET /protection")).toBe(true);
});

test("opens directly on the authenticator when this Mac is unavailable and announces rejected codes", async () => {
  const { unlockWithDevice } = await openUnlock({ device: false });
  expect(text()).not.toContain("Touch ID");
  expect(unlockWithDevice).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(codeField());
  await type(codeField(), "123456");
  await until(() => document.querySelector('[role="alert"]')?.textContent === "Incorrect code");
  expect(codeField()?.getAttribute("aria-invalid")).toBe("true");
  expect(codeField()?.value).toBe("");
});

test("keeps the device action busy and reports cancellation without offering an unconfigured code", async () => {
  const { unlockWithDevice } = await openUnlock({ code: false });
  const attempt = Promise.withResolvers<DesktopUnlock>();
  unlockWithDevice.mockImplementation(() => attempt.promise);
  const action = button("Unlock with Touch ID");
  await click("Unlock with Touch ID");
  await until(() => action.disabled);
  expect(action.getAttribute("aria-busy")).toBe("true");
  expect(text()).not.toContain("Use code");
  attempt.resolve(CANCELLED);
  await until(() => text().includes("Cancelled."));
  expect(action.disabled).toBe(false);
});

test("keeps the code read-only during lockout and provides an accessible status", async () => {
  await openUnlock({ device: false, locked: true });
  expect(codeField()?.readOnly).toBe(true);
  expect(document.querySelector('[role="status"]')?.textContent).toContain("Too many attempts");
});

test("offers help and escape when no method is available here", async () => {
  const { result } = await openUnlock({ device: false, code: false });
  expect(text()).toContain("No unlock method is available");
  expect(text()).not.toContain("Touch ID");
  expect(codeField()).toBeNull();
  await act(() => {
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });
  expect(await result).toBeNull();
});

test("keeps method recovery in the original confirmation dialog", async () => {
  await openUnlock({ path: "/protection/totp" });
  expect(text()).toContain("Confirm it's you");
  expect(text()).not.toContain("Secret locked");
  expect(help()).toBeNull();
  expect(document.querySelector(".bg-background.backdrop-blur-none")).toBeNull();
  await click("Use a recovery code");
  expect(text()).toContain("Recovery code");
  await click("Back to the code");
  expect(codeField()).toBeTruthy();
});
