/// <reference types="bun" />
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { SecretView } from "@runelay/shared";
import { act, type ReactNode, useState } from "react";
import {
  click,
  openPanel,
  restoreGlobals,
  stored,
  submitForm,
  text,
  type,
  wait,
} from "@/modules/drafts/__tests__/panel-dom";

const { SecretCreateDialog } = await import("../secret-create-dialog");
const { SecretEditDialog } = await import("../secret-edit-dialog");

const SECRET: SecretView = {
  id: "s1",
  name: "stock",
  type: "note",
  fieldNames: null,
  site: null,
  vaultId: null,
  vaultName: null,
  level: "edit",
  apiKeyIds: [],
  approval: "never",
  ownerId: "u1",
  receivedFrom: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const TYPED = "the-safe-code-is-4821";

function CreatePage() {
  const [open, setOpen] = useState(true);
  return (
    <SecretCreateDialog open={open} onOpenChange={setOpen} vaultId={null} vaults={[]} onCreated={() => undefined} />
  );
}

function EditPage() {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen
      </button>
      <SecretEditDialog open={open} onOpenChange={setOpen} secret={SECRET} vaults={[]} />
    </div>
  );
}

const area = () => document.querySelector<HTMLTextAreaElement>("textarea");
const pick = async (label: string) => {
  const option = [...document.querySelectorAll<HTMLButtonElement>("button")].find((node) =>
    node.textContent?.includes(label),
  );
  if (!option) throw new Error(`option not rendered: ${label}`);
  await act(() => option.click());
  await wait();
};

let panel: Awaited<ReturnType<typeof openPanel>>;
afterEach(() => panel.close());
afterAll(restoreGlobals);

const open = async (page: () => ReactNode) => {
  panel = await openPanel(
    page,
    () => undefined,
    (path, method) => (path === "/secrets" && method === "POST" ? SECRET : []),
  );
};

describe("new secret", () => {
  test("going back from an untouched note does not ask", async () => {
    await open(() => <CreatePage />);
    await pick("Secure note");
    await click("Back");
    expect(text()).toContain("What do you want to store?");
  });

  test("going back or closing keeps the note until it is discarded", async () => {
    await open(() => <CreatePage />);
    await pick("Secure note");
    await type(area(), TYPED);
    await click("Back");
    expect(text()).toContain("Discard the draft?");
    await click("Keep editing");
    expect(area()?.value).toBe(TYPED);
    await click("Close");
    await click("Keep editing");
    expect(area()?.value).toBe(TYPED);
    await panel.go("/away");
    expect(panel.path()).toBe("/");
    await click("Keep editing");
    expect(area()?.value).toBe(TYPED);
    await click("Back");
    await click("Discard");
    expect(text()).toContain("What do you want to store?");
    await pick("Secure note");
    expect(area()?.value).toBe("");
  });

  test("never writes the draft to the browser or to the query cache", async () => {
    await open(() => <CreatePage />);
    await pick("Secure note");
    await type(area(), TYPED);
    await click("Close");
    expect(stored()).not.toContain(TYPED);
    expect(
      JSON.stringify(
        panel.client
          .getQueryCache()
          .getAll()
          .map(({ state }) => state.data),
      ),
    ).not.toContain(TYPED);
    expect(panel.requests.filter((request) => !request.startsWith("GET"))).toEqual([]);
  });

  test("saving closes and frees the navigation", async () => {
    await open(() => <CreatePage />);
    await pick("Secure note");
    await type(document.querySelector<HTMLInputElement>("form input"), "stock");
    await type(area(), TYPED);
    await click("Save");
    await wait(20);
    expect(document.querySelector("form")).toBeNull();
    await panel.go("/away");
    expect(panel.path()).toBe("/away");
  });

  test("a pasted .env survives going back and asks before closing", async () => {
    await open(() => <CreatePage />);
    await pick("Paste a .env file");
    await type(area(), "TOKEN=abc\npostgres://u:hunter2@h/db?a=1\nnoise");
    expect(text()).toContain("1 field found");
    expect(text()).toContain("Lines 2, 3 were left out.");
    expect(document.querySelector("[aria-live]")?.textContent).not.toContain("hunter2");
    await click("Continue");
    await click("Back");
    expect(area()?.value).toContain("TOKEN=abc");
    await click("Close");
    expect(text()).toContain("Discard the draft?");
  });
});

describe("while a secret is being sent", () => {
  const openSlow = async (page: () => ReactNode) => {
    const saved = Promise.withResolvers<SecretView>();
    panel = await openPanel(
      page,
      () => undefined,
      (_path, method) => (method === "GET" ? [] : saved.promise),
    );
    return saved;
  };
  const expectLocked = async () => {
    expect(document.querySelector("form fieldset")?.hasAttribute("disabled")).toBe(true);
    await type(area(), "late text");
    expect(area()?.value).toBe(TYPED);
    await submitForm();
    await click("Close");
    expect(area()?.value).toBe(TYPED);
    expect(text()).not.toContain("Discard the draft?");
    expect(panel.requests.filter((request) => !request.startsWith("GET"))).toHaveLength(1);
  };

  test("a new note is locked until the answer", async () => {
    const saved = await openSlow(() => <CreatePage />);
    await pick("Secure note");
    await type(document.querySelector<HTMLInputElement>("form input"), "stock");
    await type(area(), TYPED);
    await click("Save");
    await expectLocked();
    saved.resolve(SECRET);
    await wait(20);
    expect(document.querySelector("form")).toBeNull();
  });

  test("an edited note is locked until the answer", async () => {
    const saved = await openSlow(() => <EditPage />);
    await type(area(), TYPED);
    await click("Save");
    await expectLocked();
    saved.resolve(SECRET);
    await wait(20);
    expect(document.querySelector("form")).toBeNull();
  });
});

describe("edit secret", () => {
  test("asks before dropping a change and starts clean when reopened", async () => {
    await open(() => <EditPage />);
    await type(area(), TYPED);
    await click("Cancel");
    await click("Keep editing");
    expect(area()?.value).toBe(TYPED);
    await click("Cancel");
    await click("Discard");
    expect(document.querySelector("form")).toBeNull();
    await click("Reopen");
    expect(area()?.value).toBe("");
    await click("Cancel");
    expect(document.querySelector("form")).toBeNull();
  });
});
