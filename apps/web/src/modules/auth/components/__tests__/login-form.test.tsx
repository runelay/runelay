/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";

const dom = new Window({ url: "http://runelay.test/login" });
const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  location: dom.location,
  localStorage: dom.localStorage,
  FormData: dom.FormData,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  SVGElement: dom.SVGElement,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  scrollTo: () => undefined,
  IS_REACT_ACT_ENVIRONMENT: true,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

const refused = { code: "UNSET", status: 429, seconds: 0 };
const fetched = spyOn(globalThis, "fetch").mockImplementation(
  Object.assign(
    async () =>
      Response.json(
        { code: refused.code, message: "no" },
        { status: refused.status, headers: { "retry-after": String(refused.seconds) } },
      ),
    { preconnect: () => undefined },
  ),
);

dom.localStorage.setItem("runelay-sound", "off");

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { createRoot } = await import("react-dom/client");
const { useToasts } = await import("@/lib/toast");
const { LoginForm } = await import("../login-form");

const Toasts = () => (
  <output>
    {useToasts()
      .map(({ message }) => message)
      .join()}
  </output>
);

let root: Root;
let router: ReturnType<typeof routerFor>;

const routerFor = () => {
  const rootRoute = createRootRoute();
  const login = createRoute({
    getParentRoute: () => rootRoute,
    path: "/login",
    validateSearch: ({ mode }: Record<string, unknown>) => ({ mode: mode === "signup" ? "signup" : "signin" }) as const,
    component: () => <LoginForm mode={login.useSearch().mode ?? "signin"} />,
  });
  const invite = createRoute({
    getParentRoute: () => rootRoute,
    path: "/invite",
    component: () => (
      <LoginForm
        mode="signup"
        invite={{ token: "t1", email: "bia@runelay.test", onAuthenticated: () => Promise.resolve() }}
      />
    ),
  });
  return createRouter({
    routeTree: rootRoute.addChildren([login, invite]),
    history: createMemoryHistory({ initialEntries: ["/login"] }),
  });
};

const refuse = (code: string, seconds: number, status = 429) => Object.assign(refused, { code, seconds, status });

const find = <T extends Element>(selector: string) => {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`${selector} not rendered`);
  return node;
};

const field = (name: string) => find<HTMLInputElement>(`input[name="${name}"]`);
const button = () => find<HTMLButtonElement>('button[type="submit"]');

const type = (name: string, text: string) =>
  act(async () => {
    const node = field(name);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value")?.set?.call(node, text);
    node.dispatchEvent(new window.Event("input", { bubbles: true }));
  });

const flush = async () => {
  for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
};

const submit = () =>
  act(async () => {
    find("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await flush();
  });

const wait = (seconds: number) =>
  act(async () => {
    jest.advanceTimersByTime(seconds * 1_000);
    await flush();
  });

const goTo = (mode: "signin" | "signup") =>
  act(async () => {
    await router.navigate({ to: "/login", search: { mode } });
  });

beforeEach(async () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
  router = routerFor();
  await router.load();
  await act(async () =>
    root.render(
      <>
        <RouterProvider router={router} />
        <Toasts />
      </>,
    ),
  );
  jest.useFakeTimers();
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  fetched.mockClear();
});

afterAll(() => {
  fetched.mockRestore();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("a locked account counts down, keeps the fields and never resends by itself", async () => {
  refuse("LOGIN_LOCKED", 30);
  await type("email", "ana@runelay.test");
  await type("password", "senha-forte-123");
  await submit();
  expect(document.body.textContent).toContain("Too many attempts on this account. Try again in 0:30.");
  expect(button().disabled).toBe(true);
  expect([field("email").value, field("password").value]).toEqual(["ana@runelay.test", "senha-forte-123"]);

  await submit();
  expect(fetched).toHaveBeenCalledTimes(1);

  await wait(10);
  expect(document.body.textContent).toContain("0:20");
  await type("email", "bia@runelay.test");
  expect(button().disabled).toBe(false);
  await type("email", "ANA@runelay.test");
  expect(button().disabled).toBe(true);

  await wait(20);
  expect(button().disabled).toBe(false);
  expect(field("password").value).toBe("senha-forte-123");
  expect(fetched).toHaveBeenCalledTimes(1);
});

test("a locked account does not stop another one from signing in", async () => {
  refuse("LOGIN_LOCKED", 30);
  await type("email", "ana@runelay.test");
  await type("password", "senha-forte-123");
  await submit();
  await submit();
  expect(fetched).toHaveBeenCalledTimes(1);
  await type("email", "bia@runelay.test");
  await submit();
  expect(fetched).toHaveBeenCalledTimes(2);
});

test("a refused sign-up does not hold the sign-in", async () => {
  await goTo("signup");
  refuse("RATE_LIMITED", 60);
  await type("name", "Ana");
  await type("email", "ana@runelay.test");
  await type("password", "senha-forte-123");
  await submit();
  expect(document.body.textContent).toContain("Too many attempts from this network. Try again in 1:00.");
  expect(field("name").value).toBe("Ana");
  expect(button().disabled).toBe(true);
  await goTo("signin");
  expect(field("email").value).toBe("ana@runelay.test");
  expect(button().disabled).toBe(false);
  await goTo("signup");
  expect(button().disabled).toBe(true);
});

test("an invite bound to an email starts with it filled in", async () => {
  await act(async () => {
    await router.navigate({ to: "/invite", search: { token: "t1" } });
  });
  expect(field("email").value).toBe("bia@runelay.test");
  await type("email", "ana@runelay.test");
  expect(field("email").value).toBe("ana@runelay.test");
});

test("wrong credentials are told with the text of the panel, not the one from the server", async () => {
  refuse("INVALID_EMAIL_OR_PASSWORD", 0, 401);
  await type("email", "ana@runelay.test");
  await type("password", "senha-errada-123");
  await submit();
  expect(find("output").textContent).toBe("Wrong email or password.");
  expect(button().disabled).toBe(false);
});
