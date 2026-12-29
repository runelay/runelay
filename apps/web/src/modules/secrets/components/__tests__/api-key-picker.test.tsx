/// <reference types="bun" />
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { type ApiKeyView, SECRET_GRANTS_MAX, type SecretView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { act, useState } from "react";
import { button, click, openPanel, restoreGlobals, text, type, wait } from "@/modules/drafts/__tests__/panel-dom";
import type { PickedApiKey } from "../api-key-picker";

const { ApiKeyPicker } = await import("../api-key-picker");
const { SecretReaders } = await import("../secret-readers");
const { SecretCreateDialog } = await import("../secret-create-dialog");
const { secretQuery } = await import("@/modules/secrets/api/secrets.api");
const { Toaster } = await import("@/components/ui/overlay/toaster");

const keyOf = (id: string): ApiKeyView => ({
  id,
  name: id,
  start: "rl_",
  createdAt: "2026-12-01T00:00:00.000Z",
  lastRequest: null,
  expiresAt: null,
  ownerId: "u1",
});

const KEYS = ["mail-one", "mail-two", "desk"].map(keyOf);

const SECRET: SecretView = {
  id: "s1",
  name: "stock",
  type: "note",
  fieldNames: null,
  site: null,
  vaultId: null,
  vaultName: null,
  level: "edit",
  apiKeyIds: ["desk"],
  approval: "never",
  ownerId: "u1",
  receivedFrom: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const found = (path: string, keys = KEYS) => {
  const query = new URLSearchParams(path.split("?")[1]).get("query") ?? "";
  return keys.filter(({ name }) => name?.includes(query));
};

const picked = (...ids: string[]) => ids.map((id) => ({ id, name: id }));

let panel: Awaited<ReturnType<typeof openPanel>>;
let changes: string[][] = [];

afterEach(() => panel.close());
afterAll(restoreGlobals);

function PickerPage({ initial }: { initial: PickedApiKey[] }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <ApiKeyPicker
        value={value}
        onChange={(next) => {
          changes.push(next.map(({ id }) => id));
          setValue(next);
        }}
        trigger={<button type="button">Pick</button>}
      />
      <Toaster />
    </div>
  );
}

function DetailPage() {
  const { data } = useQuery({ ...secretQuery(SECRET.id), enabled: false });
  return <SecretReaders secret={data ?? SECRET} />;
}

const openPicker = async (initial: PickedApiKey[], answer: (path: string) => unknown = (path) => found(path)) => {
  changes = [];
  panel = await openPanel(
    () => <PickerPage initial={initial} />,
    () => undefined,
    answer,
  );
  await click("Pick");
  await ready();
};

const until = async (check: () => boolean) => {
  const deadline = Date.now() + 4000;
  while (!check() && Date.now() < deadline) await wait(10);
  expect(check()).toBe(true);
};

const all = () => button("Select all");
const ready = () => until(() => !all().disabled);
const asked = (query: string) => until(() => panel.requests.some((request) => request.endsWith(`query=${query}`)));
const state = () => all().getAttribute("aria-checked");
const search = (query: string) => type(document.querySelector<HTMLInputElement>("input[type=search]"), query);

describe("select all agents", () => {
  test("goes from none to all and back, one change each time", async () => {
    await openPicker([]);
    expect(state()).toBe("false");
    await click("Select all");
    expect(state()).toBe("true");
    await click("Select all");
    expect(state()).toBe("false");
    expect(changes).toEqual([["mail-one", "mail-two", "desk"], []]);
  });

  test("a partial selection is completed", async () => {
    await openPicker(picked("mail-two"));
    expect(state()).toBe("mixed");
    await click("Select all");
    expect(changes).toEqual([["mail-two", "mail-one", "desk"]]);
  });

  test("only changes the search results and keeps the rest", async () => {
    await openPicker(picked("desk"));
    await search("mail");
    expect(all().disabled).toBe(true);
    await ready();
    expect(state()).toBe("false");
    await click("Select all");
    await click("Select all");
    expect(changes).toEqual([["desk", "mail-one", "mail-two"], ["desk"]]);
  });

  test("is off while the search is on its way", async () => {
    const answer = Promise.withResolvers<ApiKeyView[]>();
    await openPicker([], (path) => (path.includes("query=mail") ? answer.promise : found(path)));
    await search("mail");
    await asked("mail");
    await wait();
    expect(all().disabled).toBe(true);
    await click("Select all");
    expect(changes).toEqual([]);
    answer.resolve(found("?query=mail"));
    await ready();
  });

  test("is off when nothing is found or the search fails", async () => {
    await openPicker([], (path) => {
      if (path.includes("query=broken")) throw new Error("offline");
      return found(path);
    });
    await search("nobody");
    await until(() => text().includes("No agent found."));
    expect(all().disabled).toBe(true);
    await search("broken");
    await asked("broken");
    await until(() => panel.client.isFetching() === 0);
    expect(all().disabled).toBe(true);
    await search("");
    await ready();
  });

  test("goes up to the limit and explains when it would pass", async () => {
    const keys = Array.from({ length: SECRET_GRANTS_MAX }, (_, index) => keyOf(`k${index}`));
    await openPicker([], (path) => found(path, keys));
    await click("Select all");
    expect(changes[0]).toHaveLength(SECRET_GRANTS_MAX);
    await panel.close();
    await openPicker(picked("elsewhere"), (path) => found(path, keys));
    await click("Select all");
    expect(changes).toEqual([]);
    expect(state()).toBe("false");
    expect(text()).toContain(`The limit is ${SECRET_GRANTS_MAX} agents per secret.`);
  });
});

test("the detail saves the whole selection in one request", async () => {
  const saved: unknown[] = [];
  panel = await openPanel(
    () => <DetailPage />,
    (client) => client.setQueryData(secretQuery(SECRET.id).queryKey, SECRET),
    (path, method, body) => {
      if (method !== "PATCH") return found(path);
      saved.push(body);
      return { ...SECRET, ...(body as object) };
    },
  );
  await click("Choose agents");
  await ready();
  expect(state()).toBe("mixed");
  await click("Select all");
  await until(() => saved.length > 0);
  await wait(20);
  expect(saved).toEqual([{ apiKeyIds: ["desk", "mail-one", "mail-two"] }]);
  expect(panel.requests.filter((request) => request.startsWith("PATCH"))).toEqual(["PATCH /secrets/s1"]);
});

test("the form only changes the draft", async () => {
  panel = await openPanel(
    () => (
      <SecretCreateDialog open onOpenChange={() => undefined} vaultId={null} vaults={[]} onCreated={() => undefined} />
    ),
    () => undefined,
    (path) => (path.startsWith("/api-keys") ? found(path) : []),
  );
  const note = [...document.querySelectorAll("button")].find((node) => node.textContent?.includes("Secure note"));
  await act(() => note?.click());
  await wait();
  const pickers = document.querySelectorAll<HTMLButtonElement>("form button[aria-haspopup=dialog]");
  await act(() => pickers[pickers.length - 1]?.click());
  await ready();
  await click("Select all");
  expect(text()).toContain("3 agents selected");
  expect(panel.requests.filter((request) => !request.startsWith("GET"))).toEqual([]);
});
