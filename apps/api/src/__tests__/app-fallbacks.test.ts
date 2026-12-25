import { expect, spyOn, test } from "bun:test";
import { ERROR_CATALOG } from "@runelay/shared";
import { auth } from "@/modules/auth/lib/better-auth";
import { body, call } from "../../test/helpers";

test("static files are served from the web dist", async () => {
  const response = await call("/index.html");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("<title>runelay</title>");
});

test("non GET requests outside the api return NOT_FOUND", async () => {
  const response = await call("/some/page", { method: "POST" });
  expect(response.status).toBe(404);
  expect((await body(response)).error?.code).toBe("NOT_FOUND");
});

test("unexpected errors become a generic INTERNAL and are logged on the server", async () => {
  const spy = spyOn(auth, "handler").mockRejectedValueOnce(new Error("kaboom"));
  const logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await call("/v1/auth/get-session");
    expect(response.status).toBe(500);
    const { error } = await body(response);
    expect(error).toMatchObject({ code: "INTERNAL", message: ERROR_CATALOG.INTERNAL.message });
    const printed = String(logged.mock.calls[0]?.[0]);
    expect(printed).toMatch(/^Error: detalhe omitido\n\s+at .+:\d+:\d+/);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("kaboom");
  } finally {
    spy.mockRestore();
    logged.mockRestore();
  }
});

test("an auth failure is logged without what the error carries", async () => {
  const printed: unknown[] = [];
  const spies = (["error", "warn", "log"] as const).map((level) =>
    spyOn(console, level).mockImplementation((...args) => void printed.push(...args)),
  );
  try {
    const context = await auth.$context;
    const lookup = spyOn(context.internalAdapter, "findUserByEmail").mockRejectedValueOnce(
      Object.assign(new Error("bound s3cret"), { params: ["s3cret"] }),
    );
    const json = { email: "a@runelay.test", password: "whatever-1" };
    const response = await call("/v1/auth/sign-in/email", { method: "POST", json });
    lookup.mockRestore();
    expect(response.status).toBe(500);
    expect((await body(response)).error?.code).toBe("INTERNAL");
    expect(Bun.inspect(printed)).not.toContain("s3cret");
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
});
