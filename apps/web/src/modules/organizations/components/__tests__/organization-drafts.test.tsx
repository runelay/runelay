/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { MeView, OrganizationView } from "@runelay/shared";
import { environmentManager, type QueryClient, useQuery } from "@tanstack/react-query";
import { act, useState } from "react";
import { click, openPanel, restoreGlobals, text, type, wait } from "@/modules/drafts/__tests__/panel-dom";

const { meQuery } = await import("@/modules/auth/api/session.api");
const { useDraftGuard } = await import("@/modules/drafts/hooks/use-draft-guard");
const { DraftGuardDialog } = await import("@/modules/drafts/components/draft-guard-dialog");
const { OrganizationSwitcher } = await import("../organization-switcher");

const own: OrganizationView = { id: "org-aaa111", name: "Pessoal", slug: "bia", logo: null, role: "owner" };
const team: OrganizationView = { ...own, id: "org-bbb222", slug: "marina", role: "member" };
const meIn = (organization: OrganizationView): MeView => ({
  user: { id: "u1", name: "Bia", email: "bia@one.test", image: null },
  organization: { ...organization, permissions: [] },
  organizations: [own, team],
});

const DraftEditor = () => {
  const [draft, setDraft] = useState("");
  const guard = useDraftGuard(draft || null, () => setDraft((current) => (current === draft ? "" : current)));
  return (
    <>
      <textarea value={draft} onChange={(event) => setDraft(event.target.value)} />
      <DraftGuardDialog
        guard={guard}
        title="Discard the draft?"
        description="It is lost."
        keepLabel="Keep"
        discardLabel="Discard"
      />
    </>
  );
};

const Page = () => {
  const { data: me } = useQuery(meQuery);
  return (
    <>
      {me && <OrganizationSwitcher me={me} />}
      <DraftEditor />
    </>
  );
};

let panel: Awaited<ReturnType<typeof openPanel>>;
let active: OrganizationView;
let switched: () => Promise<unknown>;

const answer = async (path: string, method: string) => {
  if (method === "POST") await switched();
  if (path === "/organizations" && method === "POST") return team;
  return path === "/organizations/active" ? meIn(team) : meIn(active);
};
const open = async () => {
  panel = await openPanel(
    () => <Page />,
    (client: QueryClient) => client.setQueryData(meQuery.queryKey, meIn(own)),
    answer,
  );
};
const writes = () => panel.requests.filter((request) => !request.startsWith("GET"));
const editor = () => document.querySelector("textarea");
const cached = () => panel.client.getQueryData(meQuery.queryKey)?.organization.id;
const openMenu = async () => {
  await act(() => document.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click());
  await wait();
};
const chooseTeam = async () => {
  await openMenu();
  const option = [...document.querySelectorAll<HTMLButtonElement>("[data-radix-popper-content-wrapper] button")].find(
    ({ textContent }) => textContent?.includes("BBB222"),
  );
  if (!option) throw new Error("team not listed");
  await act(() => option.click());
  await wait();
};
const nameNewTeam = async () => {
  await openMenu();
  await click("New organization");
  await type(document.querySelector<HTMLInputElement>("form input"), "Oficina");
};

beforeEach(() => {
  environmentManager.setIsServer(() => false);
  active = own;
  switched = () => Promise.resolve();
});
afterEach(() => panel.close());
afterAll(restoreGlobals);

describe("switching with a draft open", () => {
  test("keeping it calls nothing and stays where it was", async () => {
    await open();
    await type(editor(), "Changed");
    await chooseTeam();
    expect(text()).toContain("Discard the draft?");
    await click("Keep");
    expect(writes()).toEqual([]);
    expect(cached()).toBe(own.id);
    expect(panel.path()).toBe("/");
    expect(editor()?.value).toBe("Changed");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
  });

  test("discarding it switches once and does not ask again", async () => {
    await open();
    await type(editor(), "Changed");
    await chooseTeam();
    await click("Discard");
    await wait(30);
    expect(writes()).toEqual(["POST /organizations/active"]);
    expect(cached()).toBe(team.id);
    expect(panel.path()).toBe("/overview");
    expect(text()).not.toContain("Discard the draft?");
  });

  test("what is typed while it switches is neither kept nor sent as the new organization", async () => {
    const pending = Promise.withResolvers<void>();
    switched = () => pending.promise;
    await open();
    await type(editor(), "Changed");
    await chooseTeam();
    await click("Discard");
    await type(editor(), "Changed again");
    expect(cached()).toBe(own.id);
    expect(document.querySelector("button[aria-haspopup]")?.textContent).toContain("BBB222");
    pending.resolve();
    await wait(30);
    expect(panel.path()).toBe("/overview");
    expect(editor()).toBeNull();
    expect(text()).not.toContain("Discard the draft?");
  });

  test("a refused switch keeps the draft and its guard", async () => {
    switched = () => Promise.reject(new Error("offline"));
    await open();
    await type(editor(), "Changed");
    await chooseTeam();
    await click("Discard");
    await wait(30);
    expect(cached()).toBe(own.id);
    expect(editor()?.value).toBe("Changed");
    await panel.go("/away");
    expect(panel.path()).toBe("/");
  });
});

test("switches at once without a draft", async () => {
  await open();
  await chooseTeam();
  await wait(30);
  expect(text()).not.toContain("Discard the draft?");
  expect(writes()).toEqual(["POST /organizations/active"]);
  expect(panel.path()).toBe("/overview");
});

describe("creating a team", () => {
  test("asks before creating, and keeping the draft creates nothing", async () => {
    await open();
    await type(editor(), "Changed");
    await nameNewTeam();
    await click("Create organization");
    expect(text()).toContain("Discard the draft?");
    await click("Keep");
    expect(writes()).toEqual([]);
    expect(document.querySelector<HTMLInputElement>("form input")?.value).toBe("Oficina");
    expect(editor()?.value).toBe("Changed");

    active = team;
    await click("Create organization");
    await click("Discard");
    await wait(30);
    expect(writes()).toEqual(["POST /organizations"]);
    expect(cached()).toBe(team.id);
    expect(panel.path()).toBe("/overview");
  });

  test("creates at once without a draft", async () => {
    await open();
    await nameNewTeam();
    active = team;
    await click("Create organization");
    await wait(30);
    expect(text()).not.toContain("Discard the draft?");
    expect(writes()).toEqual(["POST /organizations"]);
    expect(panel.path()).toBe("/overview");
  });
});
