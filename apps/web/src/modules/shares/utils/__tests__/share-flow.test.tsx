/// <reference types="bun" />
import { afterAll, beforeEach, expect, test } from "bun:test";
import {
  createShareSchema,
  importShareSchema,
  type ShareKind,
  type SharePayload,
  type ShareView,
} from "@runelay/shared";
import { sealShare, shareLink } from "@runelay/shared/share-crypto";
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
const { useImportLink } = await import("@/modules/shares/hooks/use-import-link");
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
  expect(screen).toMatchObject({ step: "opened", opened: { item: { kind: "secret", payload: PAYLOAD } } });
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
  expect(screen).toMatchObject({ step: "opened", opened: { item: { payload: PAYLOAD } }, oneTime: true });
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

const SKILL: SharePayload<"skill"> = {
  name: "Publicar notas",
  description: "Quando publicar",
  body: "# Passos\nleia",
  files: [{ path: "scripts/enviar.sh", content: "echo ok\necho \u202Efim" }],
};
const MEMORY: SharePayload<"memory"> = { name: "Regra de sexta", description: "", type: "project", body: "corpo" };

let importing: ReturnType<typeof useImportLink>;

const Importer = ({ kind }: { kind: ShareKind }) => {
  importing = useImportLink(kind);
  return null;
};

const settle = async () => {
  await pause();
  for (let round = 0; round < 200 && importing.busy; round += 1) await pause();
};

const remoteLink = async (kind: "memory" | "skill", payload: SharePayload<"memory"> | SharePayload<"skill">) => {
  const { key, ...sealed } = await sealShare(kind, payload);
  return { url: shareLink("https://other.example", { id: sealed.id, key }), key, sealed };
};

const bodies = () => sent.map(({ url, init }) => ({ url, body: JSON.parse(String(init.body)) }));

test("a skill opens with its files and the invisible characters found in them", async () => {
  const { url, key, sealed } = await remoteLink("skill", SKILL);
  dom.location.href = "about:blank";
  dom.location.href = url;
  answer = () => ({ kind: "skill", oneTime: false, expiresAt: null, sealed });
  const unmount = await mount(<Reader />);
  await reach("opened", "gone");
  expect(screen).toMatchObject({
    step: "opened",
    opened: {
      item: { kind: "skill", payload: SKILL },
      hidden: [{ source: "scripts/enviar.sh", line: 2, found: ["U+202E"] }],
    },
  });
  expect(wire()).not.toContain(key);
  await unmount();
});

test("importing a one time skill asks first, opens once, keeps the key here and saves it turned off", async () => {
  const { url, key, sealed } = await remoteLink("skill", SKILL);
  let failures = 1;
  answer = (path, body) => {
    if (path.endsWith("/shares/import")) {
      return { kind: "skill", oneTime: true, expiresAt: null, sealed: body.confirm ? sealed : null };
    }
    failures -= 1;
    return failures < 0 ? { slug: body.slug } : null;
  };
  const unmount = await mount(<Importer kind="skill" />);
  await act(async () => importing.look(`  ${url} `));
  await settle();
  expect(importing.screen.step).toBe("confirm");
  await act(async () => void importing.confirm());
  await settle();
  expect(importing.screen).toMatchObject({ step: "preview", oneTime: true, opened: { item: { payload: SKILL } } });
  expect(bodies().map(({ body }) => body.confirm)).toEqual([false, true]);
  for (const { url: path, body } of bodies()) {
    expect(path).toBe("/v1/shares/import");
    expect(Object.keys(body).sort()).toEqual(["access", "confirm", "id", "kind", "origin"]);
    expect(importShareSchema.safeParse(body).success).toBe(true);
  }

  await act(async () => void importing.save(() => undefined));
  await settle();
  expect(importing.error).not.toBeNull();
  expect(importing.screen.step).toBe("preview");
  await act(async () => void importing.save(() => undefined));
  await settle();
  expect(importing.screen).toEqual({ step: "saved", id: "publicar-notas", name: SKILL.name });
  expect(bodies().at(-1)?.body).toMatchObject({
    enabled: false,
    visibility: "private",
    receivedFrom: "other.example",
    files: SKILL.files,
  });
  expect(wire()).not.toContain(key);
  await unmount();
});

test("a link of another kind, an incomplete one and plain http never open anything", async () => {
  const { url, key } = await remoteLink("memory", MEMORY);
  answer = () => ({ kind: "memory", oneTime: false, expiresAt: null, sealed: null });
  const unmount = await mount(<Importer kind="secret" />);
  await act(async () => importing.look(url));
  await settle();
  expect(importing.foundKind).toBe("memory");
  expect(importing.screen.step).toBe("paste");
  expect(sent).toHaveLength(1);
  expect(wire()).not.toContain(key);

  for (const bad of [url.replace(/#.*/, ""), "https://github.com/a/b", "", url.replace("https", "http")]) {
    await act(async () => importing.look(bad));
    expect(importing.error).not.toBeNull();
    expect(importing.foundKind).toBeNull();
  }
  expect(sent).toHaveLength(1);
  await unmount();
});

test("an answer that arrives after closing is ignored", async () => {
  const { url, sealed } = await remoteLink("memory", MEMORY);
  answer = () => ({ kind: "memory", oneTime: false, expiresAt: null, sealed });
  const unmount = await mount(<Importer kind="memory" />);
  await act(async () => {
    importing.look(url);
    importing.reset();
  });
  await pause();
  await pause();
  expect(importing.screen.step).toBe("paste");
  expect(importing.busy).toBe(false);
  await unmount();
});
