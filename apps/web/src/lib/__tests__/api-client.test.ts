import { afterEach, expect, spyOn, test } from "bun:test";
import { appError } from "@runelay/shared";
import { api } from "@/lib/api-client";

const refuse = (headers?: Record<string, string>) =>
  spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ data: null, error: appError("LOGIN_LOCKED") }, { status: 429, headers }),
  );

let mock: ReturnType<typeof refuse> | undefined;

afterEach(() => mock?.mockRestore());

test("a refused call says how many seconds to wait", async () => {
  mock = refuse({ "retry-after": "30" });
  expect(await api.get("/x").catch((error) => error)).toMatchObject({ code: "LOGIN_LOCKED", retryAfter: 30 });
});

test("a refused call without a wait answers zero", async () => {
  mock = refuse();
  expect(await api.get("/x").catch((error) => error)).toMatchObject({ code: "LOGIN_LOCKED", retryAfter: 0 });
});
