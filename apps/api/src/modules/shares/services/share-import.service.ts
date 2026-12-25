import {
  attempt,
  fail,
  type ImportShareInput,
  type OpenedShareView,
  ok,
  openedShareSchema,
  type Result,
  SHARE_CIPHERTEXT_MAX,
} from "@runelay/shared";
import { env } from "@/config/env";
import { SHARE_IMPORT_MAX_BYTES, SHARE_IMPORT_TIMEOUT_MS } from "@/modules/shares/constants/share.constants";
import { openShareLink } from "@/modules/shares/services/share.service";
import { allowSaving } from "@/modules/shares/services/shareable-item.service";
import { guardedFetch } from "@/modules/sources/utils/guarded-fetch";
import { readTextLimited } from "@/modules/sources/utils/read-limited";

type Answer = { data?: unknown; error?: { code?: unknown } | null } | null;

const askRemote = async (
  { origin, id, access }: ImportShareInput,
  confirm: boolean,
  signal: AbortSignal,
): Promise<Result<OpenedShareView>> => {
  const answered = await attempt(async () => {
    const response = await guardedFetch(`${origin}/v1/shares/${id}/open`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json", "user-agent": "runelay" },
      body: JSON.stringify({ access, confirm }),
      redirect: "manual",
      signal,
    });
    if (response.status === 429) {
      await response.body?.cancel();
      return { status: 429, answer: null };
    }
    return { status: response.status, answer: JSON.parse(await readTextLimited(response, SHARE_IMPORT_MAX_BYTES)) };
  }, "SHARE_UNREACHABLE");
  if (answered.error) return fail("SHARE_UNREACHABLE");
  const { status } = answered.data;
  const answer = answered.data.answer as Answer;
  if (status === 429) return fail("RATE_LIMITED");
  if (status === 404 && answer?.error?.code === "SHARE_UNAVAILABLE") return fail("SHARE_UNAVAILABLE");
  const opened = openedShareSchema.safeParse(status === 200 ? answer?.data : null);
  if (!opened.success) return fail("SHARE_UNREACHABLE");
  const { kind, oneTime, sealed } = opened.data;
  const complete = sealed !== null || (oneTime && !confirm);
  const fits = (sealed?.ciphertext.length ?? 0) <= SHARE_CIPHERTEXT_MAX[kind];
  return complete && fits ? ok(opened.data) : fail("SHARE_UNREACHABLE");
};

export const importShare = async (
  organizationId: string,
  viewerId: string,
  input: ImportShareInput,
): Promise<Result<OpenedShareView>> => {
  const allowed = allowSaving(organizationId, viewerId, input.kind);
  if (allowed.error) return allowed;
  const signal = AbortSignal.timeout(SHARE_IMPORT_TIMEOUT_MS);
  const isOwn = input.origin === new URL(env.PUBLIC_URL).origin;
  const ask = async (confirm: boolean) =>
    isOwn ? openShareLink(input.id, { access: input.access, confirm }) : askRemote(input, confirm, signal);
  const first = await ask(false);
  if (first.error) return first;
  if (first.data.kind !== input.kind) return ok({ ...first.data, sealed: null });
  if (!first.data.oneTime || !input.confirm) return first;
  const taken = await ask(true);
  if (taken.error) return taken;
  return taken.data.kind === input.kind ? taken : fail("SHARE_UNREACHABLE");
};
