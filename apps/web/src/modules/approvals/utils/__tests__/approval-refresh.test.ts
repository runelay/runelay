/// <reference types="bun" />
import { afterAll, afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import { appError, type ApprovalStatus, type ApprovalView, type ErrorCode } from "@runelay/shared";
import { environmentManager, focusManager, onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { approvalQuery } from "@/modules/approvals/api/approvals.api";

const viewOf = (status: ApprovalStatus): ApprovalView => ({
  id: "a1",
  policyId: "p1",
  policyName: "Bank",
  source: "bank",
  tool: "pay",
  args: {},
  argsHash: "hash",
  requestedBy: "u1",
  requesterName: "Ana",
  requesterEmail: null,
  apiKeyId: null,
  apiKeyName: null,
  status,
  decidedBy: null,
  deciderName: null,
  deciderApiKeyId: null,
  deciderApiKeyName: null,
  decidedAt: null,
  reason: null,
  expiresAt: "2026-01-02T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
});

const get = spyOn(api, "get");
let client: QueryClient;
let stop: () => void;

const answer = (status: ApprovalStatus) => get.mockResolvedValue(viewOf(status));

const refuse = (code: ErrorCode, retryAfter = 0) => get.mockRejectedValue(new ApiError(appError(code), retryAfter));

const flush = async () => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
};

const wait = async (seconds: number) => {
  for (let second = 0; second < seconds; second += 1) {
    jest.advanceTimersByTime(1_000);
    await flush();
  }
};

const comeBack = async () => {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await flush();
};

const watch = () => new QueryObserver(client, approvalQuery("a1")).subscribe(() => undefined);

const open = async () => {
  stop = watch();
  await wait(1);
  get.mockClear();
};

const server = environmentManager.isServer();
environmentManager.setIsServer(() => false);

afterAll(() => {
  environmentManager.setIsServer(() => server);
  get.mockRestore();
});

beforeEach(() => {
  jest.useFakeTimers();
  focusManager.setFocused(true);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 10_000 } } });
  client.mount();
});

afterEach(() => {
  stop();
  client.unmount();
  client.clear();
  focusManager.setFocused(undefined);
  get.mockReset();
  jest.useRealTimers();
});

test("follows a request every five seconds until it is settled", async () => {
  answer("pending");
  await open();
  await wait(5);
  expect(get).toHaveBeenCalledTimes(1);
  answer("approved");
  await wait(5);
  answer("used");
  await wait(5);
  expect(get).toHaveBeenCalledTimes(3);
  await wait(30);
  await comeBack();
  expect(get).toHaveBeenCalledTimes(3);
});

test("rests while the page is hidden and stops when it is left", async () => {
  answer("pending");
  await open();
  focusManager.setFocused(false);
  await wait(20);
  expect(get).toHaveBeenCalledTimes(0);
  focusManager.setFocused(true);
  await flush();
  expect(get).toHaveBeenCalledTimes(1);
  stop();
  await wait(20);
  expect(get).toHaveBeenCalledTimes(1);
});

test("waits what the server asked before trying again, also on focus and reconnect", async () => {
  answer("pending");
  await open();
  refuse("RATE_LIMITED", 30);
  await wait(5);
  expect(get).toHaveBeenCalledTimes(1);
  await wait(15);
  await comeBack();
  await wait(9);
  expect(get).toHaveBeenCalledTimes(1);
  answer("denied");
  await wait(6);
  expect(get).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(approvalQuery("a1").queryKey)?.status).toBe("denied");
});

test("opening it again waits for what is left, then resumes", async () => {
  answer("pending");
  await open();
  await wait(4);
  refuse("RATE_LIMITED", 12);
  await wait(1);
  expect(get).toHaveBeenCalledTimes(1);
  stop();
  await wait(9);
  stop = watch();
  await flush();
  await wait(2);
  expect(get).toHaveBeenCalledTimes(1);
  answer("pending");
  await wait(1);
  expect(get).toHaveBeenCalledTimes(2);
  await wait(5);
  expect(get).toHaveBeenCalledTimes(3);
});

test.each([0, 1])("a 429 asking for %d seconds still waits five, also on focus and reopening", async (retryAfter) => {
  answer("pending");
  await open();
  await wait(4);
  refuse("RATE_LIMITED", retryAfter);
  await wait(1);
  expect(get).toHaveBeenCalledTimes(1);
  await wait(4);
  await comeBack();
  stop();
  stop = watch();
  await flush();
  expect(get).toHaveBeenCalledTimes(1);
  await wait(1);
  expect(get).toHaveBeenCalledTimes(2);
});

test("gives up on a permanent refusal and keeps trying after a server failure", async () => {
  answer("pending");
  await open();
  refuse("INTERNAL");
  await wait(10);
  expect(get).toHaveBeenCalledTimes(2);
  refuse("APPROVAL_NOT_FOUND");
  await wait(5);
  expect(get).toHaveBeenCalledTimes(3);
  await wait(30);
  await comeBack();
  expect(get).toHaveBeenCalledTimes(3);
});
