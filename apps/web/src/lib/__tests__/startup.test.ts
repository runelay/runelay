import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { appError } from "@runelay/shared";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { Window } from "happy-dom";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { requireSession } from "@/modules/auth/api/session.api";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { loadWithTimeout } from "../load-with-timeout";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

afterEach(() => client.clear());

test("session and organization errors from /me lead to a fresh login with the requested path", async () => {
  const network = spyOn(globalThis, "fetch");
  try {
    const path = "/secrets?vault=personal";
    for (const code of ["SESSION_REQUIRED", "UNAUTHORIZED", "ORGANIZATION_REQUIRED", "FORBIDDEN"] as const) {
      const error = appError(code);
      network.mockResolvedValueOnce(Response.json({ data: null, error }, { status: error.status }));
      const result = await requireSession(client, path).catch((reason: unknown) => reason);
      if (!isRedirect(result)) throw new Error(`Expected login for ${code}`);
      expect(result.options).toMatchObject({ to: "/login", search: { redirect: path } });
    }
    expect(network.mock.calls.map(([url]) => url)).toEqual(Array(4).fill("/v1/me"));
    network.mockResolvedValueOnce(Response.json({ data: null, error: appError("INTERNAL") }, { status: 500 }));
    await expect(requireSession(client, path)).rejects.toMatchObject({ code: "INTERNAL" });
    network.mockRejectedValueOnce(new Error("offline"));
    await expect(requireSession(client, path)).rejects.toThrow("offline");
  } finally {
    network.mockRestore();
  }
});

test("startup timeouts abort both HTTP requests and release the cached queries for retry", async () => {
  jest.useFakeTimers();
  const network = spyOn(globalThis, "fetch");
  const keys = ownApiKeysQuery();
  try {
    network.mockReturnValueOnce(new Promise<Response>(() => {}));
    network.mockReturnValueOnce(new Promise<Response>(() => {}));
    const loading = Promise.allSettled([client.fetchQuery(onboardingQuery), client.fetchQuery(keys)]);
    expect(network.mock.calls.map(([url]) => url)).toEqual(["/v1/onboarding", "/v1/api-keys?owner=me"]);
    jest.advanceTimersByTime(3_001);
    expect((await loading).map((result) => result.status)).toEqual(["rejected", "rejected"]);
    for (const [, init] of network.mock.calls) expect((init as RequestInit).signal?.aborted).toBe(true);
    expect(client.getQueryState(onboardingQuery.queryKey)?.fetchStatus).toBe("idle");
    expect(client.getQueryState(keys.queryKey)?.fetchStatus).toBe("idle");
    const onboarding = { steps: [], completed: 0, total: 0 };
    network.mockResolvedValueOnce(Response.json({ data: onboarding, error: null }));
    network.mockResolvedValueOnce(Response.json({ data: [], error: null }));
    expect(await client.fetchQuery(onboardingQuery)).toEqual(onboarding);
    expect(await client.fetchQuery(keys)).toEqual([]);
  } finally {
    network.mockRestore();
    jest.useRealTimers();
  }
});

test("times out even if the loader never responds to cancellation", async () => {
  const signals: AbortSignal[] = [];
  const pending = loadWithTimeout((signal) => {
    signals.push(signal);
    return new Promise<never>(() => {});
  }, 5);
  await expect(pending).rejects.toThrow("Loading timed out");
  expect(signals[0]?.aborted).toBe(true);
  expect(await loadWithTimeout(async () => "ready")).toBe("ready");
});

test("the static screen offers a manual retry without storage or an entry module", () => {
  const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
  const dom = new Window();
  const start = html.indexOf("<script>");
  const script = html.slice(start + "<script>".length, html.indexOf("</script>", start));
  const body = html.indexOf('<div id="startup">');
  expect(start).toBeLessThan(body);
  let reloads = 0;
  const timers = new Set<() => void>();
  runInNewContext(script, {
    document: dom.document,
    navigator: { language: "pt-BR" },
    window: { location: { reload: () => reloads++ }, matchMedia: () => ({ matches: true }) },
    setTimeout: (fn: () => void) => {
      timers.add(fn);
      return fn;
    },
    clearTimeout: (fn: () => void) => timers.delete(fn),
  });
  expect(dom.document.documentElement.classList.contains("dark")).toBe(true);
  expect(timers.size).toBe(0);
  dom.document.body.innerHTML = html.slice(body, html.indexOf('<script type="module"', body));
  dom.document.dispatchEvent(new dom.Event("readystatechange"));
  dom.document.dispatchEvent(new dom.Event("readystatechange"));
  expect(timers.size).toBe(1);
  const screen = dom.document.getElementById("startup");
  const retry = screen?.querySelector("button");
  expect(retry?.hidden).toBe(true);
  for (const timer of timers) timer();
  expect(reloads).toBe(0);
  expect(retry?.hidden).toBe(false);
  retry?.click();
  expect(reloads).toBe(1);
  screen?.dispatchEvent(new dom.Event("ready"));
  expect(timers.size).toBe(0);
  expect(screen?.hasAttribute("hidden")).toBe(true);
  screen?.dispatchEvent(new dom.Event("failed"));
  expect(screen?.hasAttribute("hidden")).toBe(false);
});
