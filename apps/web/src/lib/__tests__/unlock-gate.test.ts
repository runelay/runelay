/// <reference types="bun" />
import { afterAll, afterEach, expect, mock, spyOn, test } from "bun:test";
import { UNLOCK_HEADER } from "@runelay/shared";
import { api } from "../api-client";
import { registerUnlockGate } from "../unlock-gate";

const TOKEN = "token-de-teste";
const LOCKED = { data: null, error: { code: "UNLOCK_REQUIRED", status: 403, message: "locked" } };

const seen: (string | null)[] = [];
const network = spyOn(globalThis, "fetch");

const serve = () =>
  network.mockImplementation((async (_url: string, init: RequestInit) => {
    const token = new Headers(init.headers).get(UNLOCK_HEADER);
    seen.push(token);
    return Response.json(token === TOKEN ? { data: "done", error: null } : LOCKED);
  }) as unknown as typeof fetch);

const gate = (answer: boolean) => {
  let held: string | null = null;
  registerUnlockGate({
    token: () => held,
    open: async () => {
      if (answer) held = TOKEN;
      return answer;
    },
  });
};

afterEach(() => {
  seen.length = 0;
  network.mockClear();
});

afterAll(() => {
  network.mockRestore();
});

test("asks to unlock and then repeats the same request with the token", async () => {
  serve();
  gate(true);
  expect(await api.patch<string>("/secrets/1", { approval: "never" })).toBe("done");
  expect(seen).toEqual([null, TOKEN]);
});

test("gives the error back when the person closes the dialog", async () => {
  serve();
  gate(false);
  await expect(api.post("/secrets/1/reveal")).rejects.toMatchObject({ code: "UNLOCK_REQUIRED" });
  expect(seen).toEqual([null]);
});

test("a full token is sent once and enrollment only continues at the confirmation endpoint", async () => {
  const { holdUnlock, isUnlocked } = await import("@/modules/protection/stores/unlock.store");
  const { unlockHeaders } = await import("../unlock-gate");
  const unlock = { token: TOKEN, expiresAt: new Date(Date.now() + 60_000).toISOString() };
  holdUnlock(unlock, "full");
  expect(unlockHeaders("POST", "/api-keys")[UNLOCK_HEADER]).toBe(TOKEN);
  expect(isUnlocked()).toBe(false);
  expect(unlockHeaders("POST", "/api-keys")).toEqual({});
  holdUnlock(unlock, "full");
  expect(unlockHeaders("POST", "/protection/totp")[UNLOCK_HEADER]).toBe(TOKEN);
  expect(unlockHeaders("POST", "/api-keys")).toEqual({});
  expect(unlockHeaders("POST", "/protection/totp/confirm")[UNLOCK_HEADER]).toBe(TOKEN);
  expect(unlockHeaders("POST", "/protection/totp/confirm")).toEqual({});
});

test("tries Touch ID first and only asks in the dialog when it is refused", async () => {
  const { answerPrompt, currentPrompt, unlockTokenFor } = await import("@/modules/protection/stores/unlock.store");
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const unlockWithDevice = mock(async () => ({ error: null, code: null, token: TOKEN, expiresAt }) as object);
  const before = Object.getOwnPropertyDescriptor(globalThis, "window");
  const runelayDesktop = {
    getDeviceStatus: async () => ({ supported: true, state: "enrolled", deviceId: "mac" }),
    unlockWithDevice,
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { runelayDesktop } });
  network.mockImplementation((async () =>
    Response.json({ data: { devices: [{ id: "mac" }], methods: ["totp"] }, error: null })) as unknown as typeof fetch);
  try {
    expect(await unlockTokenFor("/secrets/1/reveal")).toBe(TOKEN);
    expect(currentPrompt()).toBeNull();

    unlockWithDevice.mockImplementation(async () => ({ error: "cancelled", code: "cancelled" }));
    const refused = unlockTokenFor("/secrets/1/reveal");
    await Bun.sleep(10);
    expect(unlockWithDevice).toHaveBeenCalledTimes(2);
    expect(currentPrompt()?.kind).toBe("unlock");
    answerPrompt(false);
    expect(await refused).toBeNull();
  } finally {
    if (before) Object.defineProperty(globalThis, "window", before);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
