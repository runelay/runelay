import type { ErrorCode, KnowledgeDetail, KnowledgeItem, KnowledgeKind, KnowledgeProposal } from "@runelay/shared";
import { body, call, createApiKey, type TestAccount } from "./helpers";

export type Caller = TestAccount | { bearer: string };

export const send = async <T = unknown>(
  caller: Caller,
  method: string,
  path: string,
  json?: unknown,
  headers: Record<string, string> = {},
) => {
  const identity = "bearer" in caller ? { bearer: caller.bearer } : { cookie: caller.cookie };
  const response = await call(`/v1${path}`, { method, json, headers, ...identity });
  return { status: response.status, ...(await body<T>(response)) };
};

export const failure = (status: number, code: ErrorCode) => ({ status, data: null, error: { code } });

export const agentOf = async (account: TestAccount): Promise<{ bearer: string }> => ({
  bearer: (await createApiKey(account, "knowledge")).key,
});

const created = async (caller: Caller, path: string, json: Record<string, unknown> & { slug: string }) => {
  const response = await send(caller, "POST", path, json);
  if (response.error) throw new Error(`${json.slug}: ${response.error.code}`);
};

export const addMemory = (caller: Caller, slug: string, json: Record<string, unknown> = {}) =>
  created(caller, "/memories", { slug, name: slug, type: "project", body: `notes about ${slug}`, ...json });

export const addSkill = (caller: Caller, slug: string, json: Record<string, unknown> = {}) =>
  created(caller, "/skills", { slug, name: slug, body: `steps of ${slug}`, ...json });

export const addFolder = async (caller: Caller, name: string, json: Record<string, unknown> = {}) =>
  (await send<{ id: string }>(caller, "POST", "/memory-folders", { name, color: "blue", ...json })).data.id;

export const detailOf = async (caller: Caller, kind: KnowledgeKind, slug: string) =>
  (await send<KnowledgeDetail>(caller, "GET", `/knowledge/items/${kind}/${slug}`)).data;

export const itemOf = async (caller: Caller, slug: string, kind: KnowledgeKind = "memory"): Promise<KnowledgeItem> =>
  (await detailOf(caller, kind, slug)).item;

export const requireReview = (caller: Caller, required: boolean, headers?: Record<string, string>) =>
  send(caller, "PATCH", "/knowledge/settings", { requireReview: required }, headers);

export const propose = (caller: Caller, slug: string, json: Record<string, unknown> = {}) =>
  send<KnowledgeProposal>(caller, "POST", "/knowledge/proposals", {
    kind: "memory",
    slug,
    title: `Title of ${slug}`,
    body: `Proposed text of ${slug}`,
    reason: "Keep it current",
    ...json,
  });

export const change = (
  caller: Caller,
  { id, updatedAt }: Pick<KnowledgeProposal, "id" | "updatedAt">,
  action: string,
  json: Record<string, unknown> = {},
) => send<KnowledgeProposal>(caller, "POST", `/knowledge/proposals/${id}`, { action, updatedAt, ...json });

export const submitted = async (caller: Caller, slug: string, json: Record<string, unknown> = {}) => {
  const draft = await propose(caller, slug, json);
  if (draft.error) throw new Error(`${slug}: ${draft.error.code}`);
  const pending = await change(caller, draft.data, "submit");
  if (pending.error) throw new Error(`${slug}: ${pending.error.code}`);
  return pending.data;
};

export const decideOn = (caller: Caller, slug: string, json: Record<string, unknown>) =>
  send<KnowledgeItem>(caller, "POST", `/memories/${slug}/decision`, { reason: "Checked with the team", ...json });
