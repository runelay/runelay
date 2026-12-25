/// <reference types="bun" />
import { afterAll, beforeEach, expect, test } from "bun:test";
import { createShareSchema, type SharePayload, type ShareView } from "@runelay/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";

const KEYS = ["window", "document", "navigator", "IS_REACT_ACT_ENVIRONMENT", "fetch"];
const originals = new Map(KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
const dom = new Window({ url: "https://vault.example/secrets" });

interface Sent {
  url: string;
  init: RequestInit;
}

let sent: Sent[] = [];
let answer: (path: string, body: Record<string, unknown>) => unknown = () => null;

const fakeFetch = async (url: string, init: RequestInit) => {
  sent.push({ url, init });
  const data = answer(url, JSON.parse(String(init.body ?? "{}")));
  return Response.json(
    data ? { data, error: null } : { data: null, error: { code: "SHARE_UNAVAILABLE", status: 404, message: "" } },
  );
};

const values = [dom, dom.document, dom.navigator, true, fakeFetch];
KEYS.forEach((key, index) => {
  Object.defineProperty(globalThis, key, { value: values[index], configurable: true, writable: true });
});

const { createRoot } = await import("react-dom/client");
const { useCreateShare } = await import("@/modules/shares/hooks/use-create-share");
const { confirmOpening, useOpenedShare } = await import("@/modules/shares/stores/opened-share.store");

const PAYLOAD: SharePayload<"secret"> = {
  name: "cartao",
  type: "card",
  fields: [
    { name: "number", value: "4111111111111111" },
    { name: "securityCode", value: "123" },
  ],
};

let creation: ReturnType<typeof useCreateShare>;
let screen: ReturnType<typeof useOpenedShare> = { step: "opening" };

const Creator = () => {
  creation = useCreateShare({ kind: "secret", id: "one", name: "cartao" }, async () => PAYLOAD);
  return null;
};

const Reader = () => {
  screen = useOpenedShare();
  return null;
};

const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 10)));

const reach = async (...steps: string[]) => {
  for (let round = 0; round < 200 && !steps.includes(screen.step); round += 1) await pause();
};

const mount = async (node: React.ReactNode) => {
  screen = { step: "opening" };
  const root = createRoot(document.createElement("div"));
  await act(() => root.render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>));
  return async () => {
    await act(() => root.unmount());
    await pause();
  };
};

const createLink = async (oneTime: boolean) => {
  const unmount = await mount(<Creator />);
  let sealed: Record<string, unknown> = {};
  answer = (path, body) => {
    if (!path.endsWith("/shares")) return null;
    sealed = Object.keys(body).length > 0 ? body : sealed;
    return { id: body.id, status: "active" } as ShareView;
  };
  await act(() => creation.create({ validity: "1h", oneTime }));
  const url = new URL(creation.link?.url ?? "");
  await unmount();
  return { url, key: url.hash.slice(1), sealed };
};

const wire = () =>
  sent.map(({ url, init }) => JSON.stringify([url, init.body, init.headers, init.referrer])).join("\n");

beforeEach(() => {
  sent = [];
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("the server gets a sealed copy and never the key or the value", async () => {
  const { key, sealed } = await createLink(true);
  expect(key).toHaveLength(43);
  expect(createShareSchema.safeParse(sealed).success).toBe(true);
  expect(Object.keys(sealed).sort()).toEqual(["accessHash", "ciphertext", "id", "nonce", "oneTime", "validity"]);
  expect(wire()).not.toContain(key);
  expect(wire()).not.toContain("4111111111111111");
  expect(wire()).not.toContain("cartao");
});

test("a normal link opens at once, without cookies, and the key stays in the page", async () => {
  const { url, key, sealed } = await createLink(false);
  sent = [];
  dom.location.href = url.href;
  answer = () => ({ kind: "secret", oneTime: false, expiresAt: "2099-01-01T00:00:00Z", sealed });
  const unmount = await mount(<Reader />);
  await reach("opened", "waiting", "gone");
  expect(screen).toMatchObject({ step: "opened", payload: PAYLOAD });
  expect(window.location.hash).toBe(`#${key}`);
  expect(sent).toHaveLength(1);
  expect(sent[0]?.init.credentials).toBe("omit");
  expect(wire()).not.toContain(key);
  await unmount();
});

test("a one time link waits for the person, then drops the key from the address", async () => {
  const { url, key, sealed } = await createLink(true);
  sent = [];
  dom.location.href = url.href;
  answer = (_path, { confirm }) => ({
    kind: "secret",
    oneTime: true,
    expiresAt: "2099-01-01T00:00:00Z",
    sealed: confirm ? sealed : null,
  });
  const unmount = await mount(<Reader />);
  await reach("opened", "waiting", "gone");
  expect(screen.step).toBe("waiting");
  expect(sent.map(({ init }) => JSON.parse(String(init.body)).confirm)).toEqual([false]);
  await act(async () => {
    confirmOpening();
    confirmOpening();
  });
  await reach("opened");
  expect(screen).toMatchObject({ step: "opened", payload: PAYLOAD, oneTime: true });
  expect(sent).toHaveLength(2);
  expect(window.location.hash).toBe("");
  expect(wire()).not.toContain(key);
  await unmount();
});

test("a refused, changed or incomplete link ends on the same screen", async () => {
  const { url, sealed } = await createLink(false);
  const refusals = [
    { href: url.href, reply: null },
    { href: url.href, reply: { kind: "memory", oneTime: false, expiresAt: null, sealed } },
    { href: url.href.replace(/#.*/, ""), reply: null },
  ];
  for (const { href, reply } of refusals) {
    dom.location.href = "about:blank";
    dom.location.href = href;
    answer = () => reply;
    const unmount = await mount(<Reader />);
    await reach("opened", "waiting", "gone");
    expect(screen).toEqual({ step: "gone" });
    await unmount();
  }
});
