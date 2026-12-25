/// <reference types="bun" />
import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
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
