/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import type { MeView, OrganizationView } from "@runelay/shared";
import { environmentManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState } from "react";
import type { Root } from "react-dom/client";
import { restoreGlobals, text, type, wait } from "@/modules/drafts/__tests__/panel-dom";

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { createRoot } = await import("react-dom/client");
const { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } = await import(
  "@tanstack/react-router"
);
const { useToasts } = await import("@/lib/toast");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { useDraftGuard } = await import("@/modules/drafts/hooks/use-draft-guard");
const { beforeDraftLoss, readDraftLoss } = await import("@/modules/drafts/stores/draft-loss.store");
const { followActiveOrganization } = await import("../follow-active-organization");

const own: OrganizationView = { id: "org-aaa111", name: "Pessoal", slug: "bia", logo: null, role: "owner" };
const team: OrganizationView = { ...own, id: "org-bbb222", slug: "marina", role: "member" };
const meIn = (organization: OrganizationView): MeView => ({
  user: { id: "u1", name: "Bia", email: "bia@one.test", image: null },
  organization: { ...organization, permissions: [] },
  organizations: [own, team],
});

const DraftPage = () => {
  const [draft, setDraft] = useState("");
  const { asking } = useDraftGuard(draft || null, () => setDraft(""));
  return (
    <>
      <textarea value={draft} onChange={(event) => setDraft(event.target.value)} />
      {asking && <p>asking</p>}
    </>
  );
};
const Toasts = () => (
  <output>
    {useToasts()
      .map(({ message }) => message)
      .join()}
  </output>
);

let root: Root;
let queryClient: QueryClient;

const open = async (path: string) => {
  const rootRoute = createRootRoute();
  const app = createRoute({ getParentRoute: () => rootRoute, id: "_app" });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      app.addChildren([
        createRoute({ getParentRoute: () => app, path: "/memory", component: DraftPage }),
        createRoute({ getParentRoute: () => app, path: "/overview", component: () => <p>overview</p> }),
      ]),
      createRoute({ getParentRoute: () => rootRoute, path: "/invite", component: () => <p>invite</p> }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  Reflect.apply(followActiveOrganization, null, [queryClient, router]);
  await act(() =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider<typeof router> router={router} />
        <Toasts />
      </QueryClientProvider>,
    ),
  );
  return () => router.state.location.pathname;
};

const readFromServer = async (organization: OrganizationView) => {
  await act(() => queryClient.fetchQuery({ ...meQuery, queryFn: () => meIn(organization), staleTime: 0 }));
  await wait(30);
};

beforeEach(() => {
  environmentManager.setIsServer(() => false);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  queryClient.clear();
});
afterAll(restoreGlobals);

test("a change made in another tab drops the draft, the pending request and the old cache", async () => {
  const path = await open("/memory");
  await readFromServer(own);
  queryClient.setQueryData(["memories"], ["from the other organization"]);
  await type(document.querySelector("textarea"), "Changed");
  let runs = 0;
  act(() => beforeDraftLoss(() => (runs += 1)));
  expect(text()).toContain("asking");

  await readFromServer(team);
  expect(path()).toBe("/overview");
  expect(document.querySelector("textarea")).toBeNull();
  expect(text()).not.toContain("asking");
  expect(readDraftLoss()).toBeNull();
  expect(runs).toBe(0);
  expect(queryClient.getQueryData(["memories"])).toBeUndefined();
  expect(document.querySelector("output")?.textContent).toBe("Now in Pessoal (BBB222 · Member).");
});

test("reading the same organization again leaves the draft alone", async () => {
  const path = await open("/memory");
  await readFromServer(own);
  await type(document.querySelector("textarea"), "Changed");
  await readFromServer({ ...own, name: "Oficina" });
  expect(path()).toBe("/memory");
  expect(document.querySelector("textarea")?.value).toBe("Changed");
});

test("outside the panel only the data is reloaded", async () => {
  const path = await open("/invite");
  await readFromServer(own);
  await readFromServer(team);
  expect(path()).toBe("/invite");
});
