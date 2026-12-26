/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { type InvitationPreviewView, organizationCode } from "@runelay/shared";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";
import { avatarGradient } from "@/lib/avatar-gradient";

const dom = new Window({ url: "http://runelay.test/invite" });
const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  localStorage: dom.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { createRoot } = await import("react-dom/client");
const { InviteHeader } = await import("../invite-header");

const preview: InvitationPreviewView = {
  organizationName: "Pessoal",
  organizationLogo: null,
  email: null,
  role: "member",
  roleName: "Membro",
  expiresAt: "2026-01-02T00:00:00.000Z",
};

let root: Root;

const render = async (view: InvitationPreviewView) => {
  await act(async () => root.render(<InviteHeader preview={view} />));
  return { text: document.body.textContent, tile: document.querySelector("span[aria-hidden]")?.className };
};

beforeEach(() => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("two teams with the same name show different identifiers, colored by them", async () => {
  const codes = ["0b8e6a52-94c1-4f3a-8d10-7f00c1a2b3c4", "5d2f9c10-11aa-4c7e-9b02-31e8d4f5a6b7"].map(organizationCode);
  expect(codes).toEqual(["A2B3C4", "F5A6B7"]);
  for (const code of codes) {
    const { text, tile } = await render({ ...preview, organizationCode: code });
    expect(text).toContain(`Team code: ${code}`);
    expect(tile).toContain(avatarGradient(code));
  }
});

test("a server that does not send the identifier still shows the invite", async () => {
  const { text, tile } = await render(preview);
  expect(text).toContain("Join Pessoal");
  expect(text).not.toContain("Team code");
  expect(tile).toContain(avatarGradient("Pessoal"));
});
