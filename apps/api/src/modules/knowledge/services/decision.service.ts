import {
  type DecisionTargetsInput,
  fail,
  type KnowledgeDecisionInput,
  type KnowledgeItem,
  ok,
  type Page,
  type Result,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { transact } from "@/db/transact";
import {
  DECISION_PINNED_MESSAGE,
  DECISION_REVIEW_MESSAGE,
  DECISION_TARGET_MESSAGE,
  EXCEPTION_ACTIVE_MESSAGE,
  EXCEPTION_DATE_MESSAGE,
} from "@/modules/knowledge/constants/knowledge.constants";
import { recordEvent } from "@/modules/knowledge/repositories/event.repository";
import {
  accessBindings,
  actorOf,
  findItem,
  hasActiveException,
  itemView,
  pageRows,
  sameAudience,
  storedItem,
} from "@/modules/knowledge/repositories/item.repository";
import { reviewRequired } from "@/modules/knowledge/repositories/settings.repository";
import type { ItemRow, KnowledgeCaller, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { ITEM_SELECT, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { reading } from "@/modules/knowledge/utils/result";
import { SQL_NOW } from "@/shared/constants/sql.constants";

interface NextState {
  status: "current" | "review" | "archived" | "superseded";
  successor?: string;
  exceptionFor?: string;
  until?: string;
}

export const writable = (item: StoredItem, revision: number): Result<null> => {
  if (item.pinned) return fail("FORBIDDEN", DECISION_PINNED_MESSAGE);
  return item.revision === revision ? ok(null) : fail("VERSION_CONFLICT");
};

const narrows = (organizationId: string, item: StoredItem, base: StoredItem) =>
  item.ownerUserId === base.ownerUserId &&
  item.folderId !== null &&
  (base.folderId === null ||
    db
      .query("SELECT 1 FROM memory_folders WHERE organization_id = ? AND id = ? AND parent_id = ?")
      .get(organizationId, item.folderId, base.folderId) !== null);

const exceptionTaken = (organizationId: string, item: StoredItem, base: StoredItem) =>
  db
    .query(
      `SELECT 1 FROM knowledge_items k JOIN memories m ON m.organization_id = k.organization_id AND m.slug = k.slug
       WHERE k.organization_id = ? AND k.kind = 'memory' AND k.exception_for = ? AND k.valid_until > ${SQL_NOW}
         AND k.id <> ? AND m.folder_id IS ?`,
    )
    .get(organizationId, base.id, item.id, item.folderId) !== null;

const relatedState = (
  caller: KnowledgeCaller,
  item: StoredItem,
  { action, target, targetId, targetRevision, until }: KnowledgeDecisionInput,
): Result<NextState> => {
  if (!target || !targetRevision) return fail("INVALID_INPUT", DECISION_TARGET_MESSAGE);
  const found = findItem(caller, "memory", target);
  if (found.error) return found;
  const base = found.data;
  const open = writable(base, targetRevision);
  if (open.error) return open;
  if (targetId && targetId !== base.id) return fail("VERSION_CONFLICT");
  const reachable = sameAudience(item, base) || (action === "exception" && narrows(caller.organizationId, item, base));
  if (base.id === item.id || !reachable || base.status !== "current" || base.validUntil) {
    return fail("CONFLICT", DECISION_TARGET_MESSAGE);
  }
  if (action === "supersede") return ok({ status: "superseded", successor: base.id });
  const end = until ? new Date(until) : null;
  if (!end || end.getTime() <= Date.now()) return fail("INVALID_INPUT", EXCEPTION_DATE_MESSAGE);
  if (exceptionTaken(caller.organizationId, item, base)) return fail("CONFLICT", EXCEPTION_ACTIVE_MESSAGE);
  return ok({ status: "current", exceptionFor: base.id, until: end.toISOString() });
};

const nextState = (caller: KnowledgeCaller, item: StoredItem, input: KnowledgeDecisionInput): Result<NextState> => {
  if (input.action === "review") return ok({ status: "review" });
  if (input.action === "archive") return ok({ status: "archived" });
  if (input.action === "confirm") return ok({ status: "current" });
  return relatedState(caller, item, input);
};

export const applyDecision = (
  caller: KnowledgeCaller,
  slug: string,
  input: Omit<KnowledgeDecisionInput, "reason"> & { reason?: string },
): Result<StoredItem> => {
  const { organizationId } = caller;
  const actor = actorOf(caller);
  if (actor.error) return actor;
  const found = findItem(caller, "memory", slug);
  if (found.error) return found;
  const item = found.data;
  const open = writable(item, input.revision);
  if (open.error) return open;
  if (input.itemId && input.itemId !== item.id) return fail("VERSION_CONFLICT");
  const reaffirms = input.action === "confirm" && !item.validUntil && ["current", "review"].includes(item.status);
  if (!reaffirms) {
    if (!item.ownerUserId && reviewRequired(organizationId)) return fail("APPROVAL_REQUIRED", DECISION_REVIEW_MESSAGE);
    if (hasActiveException(organizationId, item.id)) return fail("CONFLICT", EXCEPTION_ACTIVE_MESSAGE);
  }
  const next = nextState(caller, item, { ...input, reason: input.reason ?? "" });
  if (next.error) return next;
  const { status, successor = null, exceptionFor = null, until = null } = next.data;
  const { changes } = db
    .query(
      `UPDATE knowledge_items SET status = ?, successor = ?, exception_for = ?, valid_until = ?, confirmed_by = ?,
         confirmed_at = ${SQL_NOW}, rationale = ?, revision = revision + 1
       WHERE organization_id = ? AND id = ? AND revision = ?`,
    )
    .run(
      status,
      successor,
      exceptionFor,
      until,
      actor.data,
      input.reason ?? null,
      organizationId,
      item.id,
      item.revision,
    );
  if (!changes) return fail("VERSION_CONFLICT");
  recordEvent(caller, {
    event: "decision",
    outcome: input.action,
    itemId: item.id,
    revision: item.revision + 1,
    audience: item.audience,
  });
  return findItem(caller, "memory", slug);
};

export const decide = (caller: KnowledgeCaller, slug: string, input: KnowledgeDecisionInput): Result<KnowledgeItem> => {
  const decided = transact(() => applyDecision(caller, slug, input));
  return decided.error ? decided : ok(itemView(decided.data));
};

export const listDecisionTargets = (
  caller: KnowledgeCaller,
  slug: string,
  { action, q = "", ...page }: DecisionTargetsInput,
): Result<Page<KnowledgeItem>> =>
  reading(() => {
    const source = findItem(caller, "memory", slug);
    if (source.error) return source;
    const open = writable(source.data, source.data.revision);
    if (open.error) return open;
    const { items, ...rest } = pageRows<ItemRow>(
      `WITH ${VISIBLE_ITEMS}
       SELECT ${ITEM_SELECT} FROM visible_items v
       WHERE v.kind = 'memory' AND v.id <> $item AND v.pinned = 0 AND v.status = 'current' AND v.valid_until IS NULL
         AND v.owner_user_id IS $owner
         AND (v.folder_id IS $folder OR ($wider AND (v.folder_id IS NULL OR v.folder_id = (
           SELECT parent_id FROM memory_folders WHERE organization_id = $organization AND id = $folder))))
         AND instr(lower(v.name || ' ' || v.slug), lower($q)) > 0`,
      {
        ...accessBindings(caller),
        item: source.data.id,
        owner: source.data.ownerUserId,
        folder: source.data.folderId,
        wider: action === "exception" && source.data.folderId ? 1 : 0,
        q,
      },
      "v.updated_at DESC, v.id",
      page,
    );
    return ok({ ...rest, items: items.map((row) => itemView(storedItem(row))) });
  });
