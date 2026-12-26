/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { ActivityCallsStatsView, ActivityCallView, ActivityUsageView, TeamEntryView } from "@runelay/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act, type ReactNode } from "react";
import type { Root } from "react-dom/client";
import type { ActivityCallsFilter } from "@/modules/activity/api/activity-calls.api";

const dom = new Window({ url: "https://panel.example/activity" });
dom.localStorage.setItem("runelay-sound", "off");
let requested: string[] = [];
let answer: (path: string) => unknown = () => [];
const fakeFetch = async (url: string) => {
  const path = url.replace("/v1", "");
  requested.push(path);
  const data = await answer(path);
  return Response.json(
    data ? { data, error: null } : { data: null, error: { code: "INTERNAL", status: 500, message: "offline" } },
  );
};

const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: { language: "en", userAgent: "" },
  localStorage: dom.localStorage,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  Node: dom.Node,
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  NodeFilter: dom.NodeFilter,
  MutationObserver: dom.MutationObserver,
  CustomEvent: dom.CustomEvent,
  Event: dom.Event,
  EventTarget: dom.EventTarget,
  IS_REACT_ACT_ENVIRONMENT: true,
  fetch: fakeFetch,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values))
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });

const { createRoot } = await import("react-dom/client");
const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { teamQuery } = await import("@/modules/teams/api/teams.api");
const { activityCallsQuery, callsFilterOf } = await import("@/modules/activity/api/activity-calls.api");
const { activityUsageQuery, usageFilterOf } = await import("@/modules/activity/api/activity-usage.api");
const { HOME_CATEGORY } = await import("@/components/layout/nav-items");
const { Route: ActivityRoute } = await import("@/routes/_app/activity");
const { Route: UsageRoute } = await import("@/routes/_app/usage");
const { ActivityList } = await import("../activity-list");
const { ActivityStats } = await import("../activity-stats");
const { MemberFilter } = await import("../member-filter");
const { MemberPicker } = await import("../member-picker");
const { UsageList } = await import("../usage-list");

const person = (userId: string, name: string, email: string): TeamEntryView => ({
  kind: "member",
  id: `m-${userId}`,
  userId,
  name,
  email,
  image: null,
  role: "member",
  roleName: "Member",
  createdAt: "2026-12-01T00:00:00.000Z",
});
const ANA = person("u1", "Ana", "ana@one.test");
const OTHER_ANA = person("u2", "Ana", "ana@two.test");

let client: QueryClient;
let root: Root;

const text = () => document.body.textContent ?? "";
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const combobox = () => {
  const node = document.querySelector<HTMLInputElement>('[role="combobox"]');
  if (!node) throw new Error("combobox not rendered");
  return node;
};
const wait = (ms = 0) => act(() => Bun.sleep(ms));
const show = async (node: ReactNode) => {
  await act(() => root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>));
  await wait(5);
};
const press = (key: string) =>
  act(() => {
    combobox().dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
const type = (value: string) =>
  act(() => {
    const node = combobox();
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value")?.set?.call(node, value);
    node.dispatchEvent(new window.Event("input", { bubbles: true }));
  });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  requested = [];
  answer = () => [];
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  client.clear();
});

afterAll(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    if (!descriptor) Reflect.deleteProperty(globalThis, key);
  }
});

describe("member picker", () => {
  test("searches members on the server and tells namesakes apart", async () => {
    answer = (path) => (path.includes("query=") ? [OTHER_ANA] : [ANA, OTHER_ANA]);
    const picked: (string | undefined)[] = [];
    await show(<MemberPicker onSelect={(id) => picked.push(id)} />);
    expect(options().map((option) => option.textContent)).toEqual([
      "All members",
      "AAnaana@one.test",
      "AAnaana@two.test",
    ]);

    await type("two");
    await press("Enter");
    expect(picked).toEqual([]);

    await wait(320);
    await wait(5);
    expect(requested).toEqual([
      "/organizations/members?status=member",
      "/organizations/members?query=two&status=member",
    ]);
    expect(options()).toHaveLength(1);
    await press("Enter");
    expect(picked).toEqual(["u2"]);
  });

  test("moves with the arrows and keeps the current choice on enter", async () => {
    answer = () => [ANA, OTHER_ANA];
    const picked: (string | undefined)[] = [];
    await show(<MemberPicker value="u1" onSelect={(id) => picked.push(id)} />);
    await press("Enter");
    await press("ArrowDown");
    expect(combobox().getAttribute("aria-activedescendant")).toBe(options()[2]?.id ?? "");
    await press("Enter");
    await press("ArrowDown");
    await press("Enter");
    expect(picked).toEqual(["u1", "u2", undefined]);
  });

  test("blocks clicks on the previous results until the new ones arrive", async () => {
    const late = Promise.withResolvers<TeamEntryView[]>();
    const later = Promise.withResolvers<TeamEntryView[]>();
    const answers: Record<string, unknown> = { two: late.promise, nobody: [], ana: later.promise };
    answer = (path) => answers[new URLSearchParams(path.split("?")[1]).get("query") ?? ""] ?? [ANA, OTHER_ANA];
    const picked: (string | undefined)[] = [];
    await show(<MemberPicker onSelect={(id) => picked.push(id)} />);
    const tap = (index: number) =>
      act(() => {
        const option = options()[index];
        option?.dispatchEvent(new window.Event("pointerdown", { bubbles: true, cancelable: true }));
        option?.click();
      });
    const disabled = () => options().map((option) => option.getAttribute("aria-disabled"));
    expect(disabled()).toEqual([null, null, null]);

    await type("two");
    expect(disabled()).toEqual(["true", "true", "true"]);
    await tap(1);

    await wait(320);
    expect(requested.at(-1)).toBe("/organizations/members?query=two&status=member");
    expect(disabled()).toEqual(["true", "true", "true"]);
    expect(options()[0]?.textContent).toBe("All members");
    await tap(1);
    await press("ArrowDown");
    expect(combobox().getAttribute("aria-activedescendant")).toBe(options()[1]?.id ?? "");
    await press("Enter");
    expect(picked).toEqual([]);

    late.resolve([OTHER_ANA]);
    await wait(5);
    expect(disabled()).toEqual([null]);
    await tap(0);
    expect(picked).toEqual(["u2"]);

    await type("nobody");
    await wait(320);
    await wait(5);
    expect(text()).toContain("Nobody matches this search.");
    await type("ana");
    expect(text()).not.toContain("Nobody matches this search.");
    await wait(320);
    expect(text()).not.toContain("Nobody matches this search.");
    expect(options()).toHaveLength(0);
    later.resolve([ANA]);
    await wait(5);
    expect(options()).toHaveLength(1);
  });

  test("cancels the pending search when it closes", async () => {
    await show(<MemberPicker onSelect={() => {}} />);
    const started = spyOn(globalThis, "setTimeout");
    const cleared = spyOn(globalThis, "clearTimeout");
    try {
      await type("two");
      const search = started.mock.calls.findIndex(([, delay]) => delay === 280);
      const timer = started.mock.results[search]?.value;
      expect(timer).toBeDefined();
      await act(() => root.render(null));
      expect(cleared.mock.calls.some(([id]) => id === timer)).toBe(true);
    } finally {
      started.mockRestore();
      cleared.mockRestore();
    }
  });

  test("offers a retry when the members fail to load", async () => {
    answer = () => null;
    await show(<MemberPicker onSelect={() => {}} />);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("Try again");
  });
});

describe("member filter", () => {
  const trigger = () => document.querySelector("button")?.getAttribute("aria-label");

  test("names the member a link selects and keeps it after a refresh", async () => {
    answer = () => [ANA, OTHER_ANA];
    await show(<MemberFilter value="u2" onChange={() => {}} />);
    expect(trigger()).toBe("Member: Ana, ana@two.test");
    await act(() => client.invalidateQueries());
    expect(trigger()).toBe("Member: Ana, ana@two.test");
  });

  test("says when the selected member left", async () => {
    answer = () => [ANA];
    await show(<MemberFilter value="gone" onChange={() => {}} />);
    expect(trigger()).toBe("Member: Removed member");
  });
});

const call: ActivityCallView = {
  id: 1,
  source: "github",
  tool: "list_issues",
  ok: true,
  cached: false,
  durationMs: 20,
  createdAt: "2026-12-24T10:00:00.000Z",
  keyId: "k1",
  keyName: "Codex",
  member: { kind: "member", userId: "u1", name: "Ana", email: "ana@one.test", image: null },
};

const statsOf = (items: ActivityCallView[]): ActivityCallsStatsView => {
  const errors = items.filter(({ ok }) => !ok).length;
  return {
    calls: items.length,
    errors,
    errorRate: items.length ? errors / items.length : 0,
    averageMs: items.length ? 20 : null,
    agents: new Set(items.map(({ keyId }) => keyId)).size,
    lastCallAt: items[0]?.createdAt ?? null,
  };
};
const pageOf = (items: ActivityCallView[]) => ({
  items,
  total: items.length,
  nextCursor: null,
  stats: statsOf(items),
});
const rows = () => [...document.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]')];
const dialog = () => document.querySelector('[role="dialog"]');

describe("activity list", () => {
  const showCalls = async (filter: ActivityCallsFilter, items: ActivityCallView[], canSeeMembers = true) => {
    client.setQueryData(activityCallsQuery(filter).queryKey, { pages: [pageOf(items)], pageParams: [0] });
    await show(
      <ActivityList filter={filter} filtered={Object.values(filter).some(Boolean)} canSeeMembers={canSeeMembers} />,
    );
  };

  test("keeps calls of different days in one list with their author", async () => {
    await showCalls({}, [
      call,
      { ...call, id: 2, createdAt: "2026-12-23T10:00:00.000Z", member: { kind: "removed" } },
      { ...call, id: 3, createdAt: "2026-12-22T10:00:00.000Z", member: null },
    ]);
    expect(document.querySelectorAll("ul")).toHaveLength(1);
    expect([...document.querySelectorAll("time")].map((time) => time.dateTime)).toEqual([
      "2026-12-24T10:00:00.000Z",
      "2026-12-23T10:00:00.000Z",
      "2026-12-22T10:00:00.000Z",
    ]);
    expect(text()).toContain("Ana");
    expect(text()).toContain("Removed member");
    expect(text()).toContain("Unidentified");
  });

  test("shows the failure instead of an empty list", async () => {
    answer = () => null;
    await show(<ActivityList filter={{}} filtered={false} canSeeMembers />);
    expect(text()).toContain("Couldn't load this page.");
    expect(text()).not.toContain("No calls yet");
  });

  test("feeds the cards and the list from the same response and refresh", async () => {
    const failed = { ...call, id: 2, ok: false };
    let items = [failed];
    answer = (path) => (path.startsWith("/activity/calls") ? pageOf(items) : []);
    const activity = () => requested.filter((path) => path.startsWith("/activity"));
    await show(
      <div>
        <ActivityStats filter={{}} />
        <ActivityList filter={{}} filtered={false} canSeeMembers />
      </div>,
    );
    expect(activity()).toEqual(["/activity/calls?cursor=0&limit=40"]);
    expect(rows()).toHaveLength(1);
    expect(text()).toContain("1 failed");
    expect(text()).toContain("key with calls");
    expect(text()).not.toContain("keys with calls");

    items = [{ ...failed, id: 3, keyId: "k2" }, failed, call];
    await act(() => client.refetchQueries());
    await wait(5);
    expect(activity()).toEqual(["/activity/calls?cursor=0&limit=40", "/activity/calls?cursor=0&limit=40"]);
    expect(rows()).toHaveLength(3);
    expect(text()).toContain("2 failed");
    expect(text()).toContain("keys with calls");
  });

  test("tells a restricted identity from an unknown one", async () => {
    await showCalls({}, [
      { ...call, member: { kind: "restricted" } },
      { ...call, id: 2, member: null },
    ]);
    const hints = [...document.querySelectorAll("[title]")].map((node) => node.getAttribute("title"));
    expect(text()).toContain("Restricted identity");
    expect(text()).toContain("Unidentified");
    expect(hints).toContain("Only people who manage members see who made this call.");
    expect(hints).toContain("The call arrived with no user attached.");
  });

  test("opens the details of a refused call from a revoked key by mouse or keyboard", async () => {
    await showCalls({}, [
      { ...call, ok: false, errorCode: "FORBIDDEN", keyName: "Old laptop", keyRevoked: true },
      { ...call, id: 2, ok: false, errorCode: "APPROVAL_REQUIRED" },
      { ...call, id: 3, ok: false, keyName: null, keyRevoked: true },
    ]);
    const [refused, unapproved, legacy] = rows();
    expect(refused?.textContent).toContain("Refused");
    expect(refused?.textContent).toContain("Old laptoprevoked");
    expect(unapproved?.textContent).toContain("Not approved");
    expect(legacy?.textContent).toContain("Failed");
    expect(legacy?.textContent).toContain("Removed key");
    expect(dialog()).toBeNull();

    refused?.focus();
    expect(document.activeElement === refused).toBe(true);
    await act(() => refused?.click());
    await wait(5);
    const details = dialog()?.textContent ?? "";
    expect(details).toContain("Call details");
    expect(details).toContain("list_issues");
    expect(details).toContain("Refused, no permission");
    expect(details).toContain("Code FORBIDDEN");
    expect(details).toContain("The key was revoked. Its name is kept for the history.");
    expect(details).toContain("ana@one.test");
    expect(dialog()?.querySelector("time")?.getAttribute("datetime")).toBe(call.createdAt);

    await act(() => {
      document.activeElement?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await wait(400);
    expect(dialog()).toBeNull();
  });

  test("does not suggest a member filter to who cannot use it", async () => {
    await showCalls({ keyId: "k1" }, [], false);
    expect(text()).toContain("Try another agent, connector or status.");
    await showCalls({ keyId: "k1" }, [], true);
    expect(text()).toContain("Try another agent, member, connector or status.");
  });
});

test("usage by agent keeps the member column while filtered by member", async () => {
  const filter = usageFilterOf({ memberId: "u1" });
  const row: ActivityUsageView = {
    id: "k1",
    name: "Codex",
    image: null,
    calls: 3,
    errors: 0,
    errorRate: 0,
    changePercent: null,
    estimatedTokens: 10,
    lastUsedAt: null,
    member: { kind: "multiple", count: 2, unattributed: true },
  };
  client.setQueryData(activityUsageQuery(filter).queryKey, {
    pages: [{ items: [row, { ...row, id: "k2", member: call.member }], total: 2, nextCursor: null }],
    pageParams: [0],
  });
  await show(<UsageList filter={filter} canSeeMembers onSort={() => {}} />);
  expect([...document.querySelectorAll("th")].map((head) => head.textContent)).toEqual([
    "Agent",
    "Member",
    "Calls",
    "Errors",
    "Tokens",
    "Last used",
  ]);
  expect(text()).toContain("2 members and unidentified calls");
  expect(text()).toContain("ana@one.test");
});

describe("usage list", () => {
  const usage: ActivityUsageView = {
    id: "k1",
    name: "Old laptop",
    image: null,
    calls: 3,
    errors: 0,
    errorRate: 0,
    changePercent: null,
    estimatedTokens: 10,
    lastUsedAt: null,
    revoked: true,
  };
  const showUsage = async (items: ActivityUsageView[], canSeeMembers: boolean, query?: string) => {
    const filter = usageFilterOf({ query });
    client.setQueryData(activityUsageQuery(filter).queryKey, {
      pages: [{ items, total: items.length, nextCursor: null }],
      pageParams: [0],
    });
    await show(<UsageList filter={filter} canSeeMembers={canSeeMembers} onSort={() => {}} />);
  };

  test("keeps the name of a revoked key and marks it", async () => {
    await showUsage(
      [usage, { ...usage, id: "k2", name: null }, { ...usage, id: "k3", name: "Codex", revoked: false }],
      true,
    );
    const [named, legacy, live] = [...document.querySelectorAll("tbody tr")].map((row) => row.textContent ?? "");
    expect(named).toContain("Old laptoprevoked");
    expect(legacy).toContain("Removed key");
    expect(legacy).not.toContain("revoked");
    expect(live).toContain("Codex");
    expect(live).not.toContain("revoked");
  });

  test("explains an empty personal view without pointing at other members", async () => {
    await showUsage([], false);
    expect(text()).toContain("Your teammates' usage is shown to people who manage members.");
    await showUsage([], false, "codex");
    expect(text()).toContain("Try another name or a longer period.");
    await showUsage([], true, "codex");
    expect(text()).toContain("Try another name, another member or a longer period.");
  });
});

describe("navigation", () => {
  const parse = (search: Record<string, unknown>) => {
    const { validateSearch } = ActivityRoute.options;
    return typeof validateSearch === "function" ? validateSearch(search) : {};
  };
  const enter = (search: Record<string, unknown>): unknown => {
    try {
      return Reflect.apply(ActivityRoute.options.beforeLoad ?? (() => null), null, [{ search: parse(search) }]);
    } catch (thrown) {
      return thrown;
    }
  };

  test("lists usage right below activity", () => {
    expect(HOME_CATEGORY.paths).toContain("/usage");
    expect(HOME_CATEGORY.sections[0]?.items.map(({ link }) => link.to)).toEqual(["/overview", "/activity", "/usage"]);
  });

  test("sends old usage links to the new page with their filters", () => {
    const filters = { memberId: "u1", query: "codex", days: 90, groupBy: "member", sort: "tokens" };
    expect(enter({ tab: "usage", ...filters })).toMatchObject({
      options: { to: "/usage", search: filters, replace: true },
    });
  });

  test("keeps key links on activity", () => {
    expect(enter({ keyId: "k1", kind: "http", status: "error" })).toBeUndefined();
    expect(parse({ keyId: "k1", kind: "http", status: "error" })).toMatchObject({
      keyId: "k1",
      kind: "http",
      status: "error",
    });
  });

  const load = (route: { options: { loader?: unknown } }, deps: object, permissions: string[]) => {
    client.setQueryData(meQuery.queryKey, Object.assign(Object.create(null), { organization: { permissions } }));
    const { loader } = route.options;
    if (typeof loader !== "function") throw new Error("loader missing");
    return loader({ context: { queryClient: client }, deps });
  };

  test("prefetches the member filter only for who manages members", async () => {
    answer = (path) => (path.startsWith("/activity") ? { items: [], total: 0, nextCursor: null } : []);
    await load(ActivityRoute, callsFilterOf({ memberId: "u1" }), ["members.manage"]);
    await load(UsageRoute, { memberId: "u1", groupBy: "member" }, []);
    await wait(5);
    expect(requested).toContain("/activity/calls?cursor=0&limit=40&memberId=u1");
    expect(requested).toContain("/activity/usage?cursor=0&limit=40&days=30&groupBy=agent&sort=calls");
    expect(client.getQueryData(teamQuery({ query: "", status: "member" }).queryKey)).toEqual([]);
    expect(requested.filter((path) => path.startsWith("/organizations/members"))).toHaveLength(1);
  });
});
