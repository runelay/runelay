/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { appError, type ApprovalView, type ErrorCode, type MeView, type TeamPermission } from "@runelay/shared";
import { notifyManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";

const dom = new Window({ url: "http://runelay.test/" });
const values: Record<string, unknown> = {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  localStorage: dom.localStorage,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  Element: dom.Element,
  HTMLElement: dom.HTMLElement,
  SVGElement: dom.SVGElement,
  scrollTo: () => undefined,
  IS_REACT_ACT_ENVIRONMENT: true,
};
const originals = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
for (const [key, value] of Object.entries(values)) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

dom.localStorage.setItem("runelay-sound", "off");

const { loadDictionary } = await import("@/lib/i18n/dictionary");
await loadDictionary("en");
const { setLocale } = await import("@/lib/i18n");
await setLocale("en");
const { createRoot } = await import("react-dom/client");
const { ApiError, api } = await import("@/lib/api-client");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { approvalQuery, approvalsQuery } = await import("@/modules/approvals/api/approvals.api");
const { ApprovalDetail } = await import("../approval-detail");

const approval: ApprovalView = {
  id: "a1",
  policyId: "p1",
  policyName: "Bank",
  source: "bank",
  tool: "pay",
  args: { amount: 40 },
  argsHash: "hash",
  requestedBy: "u1",
  requesterName: "Ana",
  requesterEmail: null,
  apiKeyId: null,
  apiKeyName: null,
  status: "pending",
  decidedBy: null,
  deciderName: null,
  deciderApiKeyId: null,
  deciderApiKeyName: null,
  decidedAt: null,
  reason: null,
  expiresAt: "2026-01-02T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const get = spyOn(api, "get");
const post = spyOn(api, "post");
let root: Root;
let queryClient: QueryClient;

const meWith = (permissions: TeamPermission[]): MeView => {
  const organization = { id: "o1", name: "Oficina", slug: "oficina", logo: null, role: "member", permissions };
  return {
    user: { id: "u1", name: "Ana", email: "ana@runelay.test", image: null },
    organization,
    organizations: [organization],
  };
};

const approved: ApprovalView = {
  ...approval,
  status: "approved",
  decidedBy: "u1",
  deciderName: "Ana",
  decidedAt: "2026-01-01T01:00:00.000Z",
};

const until = async (reached: () => boolean) => {
  const deadline = performance.now() + 2_000;
  while (!reached() && performance.now() < deadline) await act(() => Bun.sleep(1));
};

const buttons = () => [...document.querySelectorAll<HTMLButtonElement>("section section button")];

const press = (label: string, times = 1) =>
  act(async () => {
    const button = buttons().find(({ textContent }) => textContent === label);
    if (!button) throw new Error(`${label} not rendered`);
    for (let count = 0; count < times; count += 1) button.click();
  });

const Page = () => {
  const { data } = useQuery({ ...approvalQuery(approval.id), refetchInterval: false });
  return data && <ApprovalDetail approval={data} />;
};

const open = async (permissions: TeamPermission[], initial: ApprovalView = approval) => {
  queryClient.setQueryData(meQuery.queryKey, meWith(permissions));
  queryClient.setQueryData(approvalQuery(initial.id).queryKey, initial);
  const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory() });
  await router.load();
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
};

const refuse = (code: ErrorCode, retryAfter = 0) =>
  post.mockRejectedValueOnce(new ApiError(appError(code), retryAfter));

const text = () => document.body.textContent;

const statusOf = () => queryClient.getQueryData(approvalQuery(approval.id).queryKey)?.status;

const render = async (view: ApprovalView) => {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <ApprovalDetail approval={view} /> }),
    history: createMemoryHistory(),
  });
  await router.load();
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return document.body.textContent;
};

beforeEach(() => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 10_000 } } });
  queryClient.setQueryData(meQuery.queryKey, meWith([]));
});

afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
  await new Promise<void>((resolve) => notifyManager.schedule(resolve));
  get.mockReset();
  post.mockReset();
});

afterAll(() => {
  get.mockRestore();
  post.mockRestore();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("links to the pending requests and to the history", async () => {
  await render(approval);
  const links = [...document.querySelectorAll("nav a")].map((link) => [link.textContent, link.getAttribute("href")]);
  expect(links).toEqual([
    ["Pending", "/settings/policies?tab=requests"],
    ["History", "/settings/policies?tab=requests&status=history"],
  ]);
});

test("tells when the same request was denied before, and only then", async () => {
  expect(await render(approval)).not.toContain("already been denied");
  expect(await render({ ...approval, previousDeniedAt: null })).not.toContain("already been denied");
  expect(await render({ ...approval, previousDeniedAt: "2026-01-01T12:00:00.000Z" })).toContain(
    "had already been denied on Jan 1, 2026",
  );
});

test("approves once on a double click, then says the agent has to repeat the call", async () => {
  await open(["approvals.decide"]);
  const listed = approvalsQuery("history").queryKey;
  queryClient.setQueryData(listed, { pages: [{ items: [], total: 0, nextCursor: null }], pageParams: [0] });
  const answer = Promise.withResolvers<ApprovalView>();
  post.mockReturnValueOnce(answer.promise);
  await press("Approve", 2);
  await until(() => post.mock.calls.length > 0);
  expect(post.mock.calls).toEqual([["/approvals/a1/approve"]]);
  await until(() => buttons().every(({ disabled }) => disabled));
  expect(buttons().map(({ disabled }) => disabled)).toEqual([true, true]);
  expect(statusOf()).toBe("pending");

  answer.resolve(approved);
  await until(() => buttons().length === 0);
  expect(statusOf()).toBe("approved");
  expect(queryClient.getQueryState(listed)?.isInvalidated).toBe(true);
  expect(text()).toContain("Decided by");
});

test("denies through its own route", async () => {
  await open(["approvals.decide"]);
  post.mockResolvedValueOnce({ ...approved, status: "denied" });
  await press("Deny");
  await until(() => statusOf() === "denied");
  expect(post.mock.calls).toEqual([["/approvals/a1/deny"]]);
  expect(statusOf()).toBe("denied");
});

test("without the permission, tells who decides and offers no button", async () => {
  await open([]);
  expect(buttons()).toHaveLength(0);
  expect(text()).toContain("The owner, an admin or someone with the Decide approvals permission decides.");
});

test("a request that expired or was decided meanwhile is read again", async () => {
  await open(["approvals.decide"]);
  refuse("CONFLICT");
  get.mockResolvedValue({ ...approval, status: "expired" });
  await press("Approve");
  await until(() => statusOf() === "expired");
  expect(get.mock.calls.map(([path]) => path)).toEqual(["/approvals/a1"]);
  expect(statusOf()).toBe("expired");
});

test("a rate limit keeps the buttons and does not ask again on its own", async () => {
  await open(["approvals.decide"]);
  refuse("RATE_LIMITED", 30);
  await press("Approve");
  await until(() => post.mock.calls.length > 0 && queryClient.isMutating() === 0 && !buttons()[0]?.disabled);
  expect(post).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledTimes(0);
  expect(buttons().map(({ disabled }) => disabled)).toEqual([false, false]);
});

test("losing the permission meanwhile removes the buttons", async () => {
  await open(["approvals.decide"]);
  refuse("FORBIDDEN");
  get.mockImplementation(async (path) => JSON.parse(JSON.stringify(path === "/me" ? meWith([]) : approval)));
  await press("Approve");
  await until(() => buttons().length === 0);
  expect(buttons()).toHaveLength(0);
  expect(queryClient.getQueryData(meQuery.queryKey)?.organization.permissions).toEqual([]);
});

test.each([
  ["approved", "The agent has to run the same call again"],
  ["used", "The agent already used this approval"],
  ["denied", "a new request opens"],
  ["expired", "This request ran out of time"],
] as const)("explains what to do next when %s", async (status, hint) => {
  expect(await render({ ...approval, status })).toContain(hint);
  expect(buttons()).toHaveLength(0);
});

test("only the requester sees the one-time decision, independently of policy permissions", async () => {
  const service = {
    ...approval,
    policyId: "",
    policyName: null,
    question: "Confirm sending\n<em>Example</em>",
    sourceOrigin: "https://gmailmcp.googleapis.com",
  };
  await open([], service);
  const preview = text();
  expect(preview).toContain("<em>Example</em>");
  expect(document.querySelector("em")).toBeNull();
  expect(preview).toContain("Google Workspace");
  expect(preview).not.toContain("Deleted policy");
  post.mockResolvedValueOnce({ ...service, status: "approved" });
  await press("Allow once", 2);
  await until(() => buttons().length === 0);
  expect(statusOf()).toBe("approved");
  expect(text()).toContain("The agent has to run the same call again");
  expect(post.mock.calls).toEqual([["/approvals/a1/consent", { allow: true }]]);
  queryClient.setQueryData(meQuery.queryKey, meWith(["approvals.decide"]));
  await render({ ...service, requestedBy: "another" });
  expect(buttons()).toHaveLength(0);
});

test("refuses service requests without using the policy route", async () => {
  const service = { ...approval, question: "Send?" };
  await open([], service);
  post.mockResolvedValueOnce({ ...service, status: "denied" });
  await press("Deny");
  await until(() => buttons().length === 0);
  expect(statusOf()).toBe("denied");
  expect(text()).toContain("a new request opens");
  expect(post.mock.calls).toEqual([["/approvals/a1/consent", { allow: false }]]);
});
