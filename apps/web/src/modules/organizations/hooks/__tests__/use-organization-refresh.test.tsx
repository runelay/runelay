/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import type { MeView } from "@runelay/shared";
import { environmentManager, focusManager, QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";
import {
  ORGANIZATION_MUTATION_KEY,
  ORGANIZATION_REFRESH_MS,
} from "@/modules/organizations/constants/organizations.constants";

const dom = new Window({ url: "http://runelay.test/overview" });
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

const { createRoot } = await import("react-dom/client");
const { api } = await import("@/lib/api-client");
const { meQuery } = await import("@/modules/auth/api/session.api");
const { useOrganizationRefresh } = await import("../use-organization-refresh");

const organization = { id: "o1", name: "Oficina", slug: "oficina", logo: null, role: "member" };
const me: MeView = {
  user: { id: "u1", name: "Bia", email: "bia@runelay.test", image: null },
  organization: { ...organization, permissions: [] },
  organizations: [organization],
};
const get = spyOn(api, "get");
let root: Root;
let queryClient: QueryClient;
let change: Promise<void>;

const Probe = () => {
  const refresh = useOrganizationRefresh();
  const { mutate } = useMutation({ mutationKey: ORGANIZATION_MUTATION_KEY, mutationFn: () => change });
  return (
    <>
      <button type="button" onClick={refresh} />
      <button type="button" onClick={() => mutate()} />
    </>
  );
};

const flush = async () => {
  for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
};
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    await flush();
  });
const press = (index: number) =>
  act(async () => {
    document.querySelectorAll("button")[index]?.click();
    await flush();
    jest.advanceTimersByTime(1);
    await flush();
  });

beforeEach(async () => {
  environmentManager.setIsServer(() => false);
  focusManager.setFocused(true);
  jest.useFakeTimers();
  get.mockResolvedValue(me);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(meQuery.queryKey, me);
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <Probe />
      </QueryClientProvider>,
    ),
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
  get.mockReset();
  jest.useRealTimers();
  focusManager.setFocused(undefined);
});

afterAll(() => {
  get.mockRestore();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

test("asks again at a moderate pace while mounted, and not in a hidden tab", async () => {
  await wait(ORGANIZATION_REFRESH_MS - 1);
  expect(get).toHaveBeenCalledTimes(0);
  await wait(1);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/me", expect.any(AbortSignal));
  expect(get.mock.calls[0]?.[1]?.aborted).toBe(false);
  focusManager.setFocused(false);
  await wait(ORGANIZATION_REFRESH_MS * 3);
  expect(get).toHaveBeenCalledTimes(1);
});

test("holds every refresh while the organization is changing, then resumes", async () => {
  const pending = Promise.withResolvers<void>();
  change = pending.promise;
  await press(1);
  await press(0);
  await wait(ORGANIZATION_REFRESH_MS * 2);
  expect(get).toHaveBeenCalledTimes(0);
  await act(async () => {
    pending.resolve();
    await flush();
    jest.advanceTimersByTime(1);
    await flush();
  });
  await press(0);
  expect(get).toHaveBeenCalledTimes(1);
});
