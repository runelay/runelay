import {
  type DismissConflictInput,
  fail,
  type KnowledgeConflict,
  type KnowledgeConflictPair,
  type KnowledgeConflictPairInput,
  type KnowledgeConflictsInput,
  type KnowledgeEdge,
  type KnowledgeNetworkInput,
  ok,
  type Page,
  type ResolveConflictInput,
  type Result,
} from "@runelay/shared";
import { transact } from "@/db/transact";
import { DIFFERENT_AUDIENCE_MESSAGE } from "@/modules/knowledge/constants/knowledge.constants";
import {
  findConflict,
  findConflictPlace,
  loadConflictSides,
  pageConflicts,
  saveDismissal,
} from "@/modules/knowledge/repositories/conflict.repository";
import {
  accessBindings,
  findItem,
  findItems,
  hasActiveException,
  itemView,
  pageRows,
  sameAudience,
} from "@/modules/knowledge/repositories/item.repository";
import { reviewRequired } from "@/modules/knowledge/repositories/settings.repository";
import { type KnowledgeRights, rightsOf } from "@/modules/knowledge/services/access.service";
import { applyDecision, writable } from "@/modules/knowledge/services/decision.service";
import type { KnowledgeCaller, PairRow, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { filedIn, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { missing, reading } from "@/modules/knowledge/utils/result";
import { updateMemory } from "@/modules/memories/services/memory.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { SQL_NOW } from "@/shared/constants/sql.constants";

type Sides = ReturnType<typeof loadConflictSides>;

const describe = (pairs: PairRow[], sides: Sides, { human, has }: KnowledgeRights): KnowledgeConflict[] =>
  pairs.flatMap(({ a, b, label }) => {
    const [first, second] = [sides.get(a), sides.get(b)];
    if (!first || !second) return [];
    const pinned = first.item.pinned || second.item.pinned;
    return [
      {
        item: { ...itemView(first.item), ...first.shown },
        other: { ...itemView(second.item), ...second.shown },
        reason: label as KnowledgeConflict["reason"],
        canDismiss: human && has("memories.write") && (!pinned || has("memories.pin")),
      },
    ];
  });

export const listConflicts = (
  caller: KnowledgeCaller,
  input: KnowledgeConflictsInput,
): Result<Page<KnowledgeConflict>> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const page = pageConflicts(caller, input);
    return ok({ ...page, items: describe(page.items, loadConflictSides(caller, page.items), rights.data) });
  });

const choicesOf = (
  { organizationId }: KnowledgeCaller,
  first: StoredItem,
  second: StoredItem,
  { human, has }: KnowledgeRights,
): Pick<KnowledgeConflictPair, "canKeepItem" | "canKeepOther" | "canMerge" | "blocked"> => {
  const closed = (blocked: KnowledgeConflictPair["blocked"]) => ({
    canKeepItem: false,
    canKeepOther: false,
    canMerge: false,
    blocked,
  });
  if (!human || !has("memories.write")) return closed("permission");
  if (first.pinned || second.pinned) return closed("pinned");
  if (!first.ownerUserId && reviewRequired(organizationId)) return closed("review");
  const canKeepItem = !hasActiveException(organizationId, second.id);
  const canKeepOther = !hasActiveException(organizationId, first.id);
  if (!canKeepItem && !canKeepOther) return closed("exception");
  return { canKeepItem, canKeepOther, canMerge: true, blocked: null };
};

const pairIds = (itemId: string | null, otherId: string | null) => (itemId && otherId ? { itemId, otherId } : null);

export const readConflict = (
  caller: KnowledgeCaller,
  { itemId, otherId, cursor: _cursor, limit: _limit, ...filter }: KnowledgeConflictPairInput,
): Result<KnowledgeConflictPair> =>
  reading(() => {
    const rights = rightsOf(caller);
    if (rights.error) return rights;
    const pair = findConflict(caller, itemId, otherId);
    if (!pair) return missing();
    const sides = loadConflictSides(caller, [pair]);
    const [conflict] = describe([pair], sides, rights.data);
    const [first, second] = [sides.get(pair.a), sides.get(pair.b)];
    if (!conflict || !first || !second) return missing();
    const place = findConflictPlace(caller, pair, filter);
    const listed = place?.a === pair.a && place.b === pair.b;
    return ok({
      conflict,
      itemBody: first.body,
      otherBody: second.body,
      ...choicesOf(caller, first.item, second.item, rights.data),
      position: listed ? place.position : null,
      total: place?.total ?? 0,
      previous: place && listed ? pairIds(place.beforeA, place.beforeB) : null,
      next: place ? (listed ? pairIds(place.afterA, place.afterB) : pairIds(place.a, place.b)) : null,
    });
  });

export const dismissConflict = (caller: KnowledgeCaller, input: DismissConflictInput): Result<{ dismissed: true }> =>
  transact(() => {
    const items = findItems(caller, [input.itemId, input.targetId]);
    const [item, target] = [items.get(input.itemId), items.get(input.targetId)];
    if (!item || !target || item.id === target.id || item.kind !== "memory" || target.kind !== "memory") {
      return missing();
    }
    if (item.pinned || target.pinned) {
      const allowed = ensurePermission(caller.organizationId, caller.viewerId, "memories.pin");
      if (allowed.error) return allowed;
    }
    if (item.revision !== input.revision || target.revision !== input.targetRevision) return fail("VERSION_CONFLICT");
    const [a = "", b = ""] = [item.id, target.id].sort();
    return saveDismissal(caller, a, b) ? ok({ dismissed: true }) : fail("VERSION_CONFLICT");
  });

export const resolveConflict = (caller: KnowledgeCaller, input: ResolveConflictInput): Result<{ resolved: true }> =>
  transact(() => {
    const items = findItems(caller, [input.keepId, input.dropId]);
    const [keep, drop] = [items.get(input.keepId), items.get(input.dropId)];
    if (!keep || !drop || keep.kind !== "memory" || drop.kind !== "memory") return missing();
    if (!sameAudience(keep, drop)) return fail("CONFLICT", DIFFERENT_AUDIENCE_MESSAGE);
    const keepOpen = writable(keep, input.keepRevision);
    if (keepOpen.error) return keepOpen;
    const dropOpen = writable(drop, input.dropRevision);
    if (dropOpen.error) return dropOpen;
    if (!findConflict(caller, keep.id, drop.id)) return fail("VERSION_CONFLICT");
    if (input.body !== undefined) {
      const { organizationId, viewerId, authMethod } = caller;
      const merged = updateMemory(organizationId, keep.slug, { body: input.body }, viewerId, authMethod);
      if (merged.error) return merged;
    }
    const current = findItem(caller, "memory", keep.slug);
    if (current.error) return current;
    const { reason } = input;
    const confirmed =
      current.data.status === "review"
        ? applyDecision(caller, keep.slug, { action: "confirm", reason, revision: current.data.revision })
        : current;
    if (confirmed.error) return confirmed;
    const superseded = applyDecision(caller, drop.slug, {
      action: "supersede",
      reason,
      revision: drop.revision,
      target: keep.slug,
      targetRevision: confirmed.data.revision,
    });
    return superseded.error ? superseded : ok({ resolved: true });
  });

export const listNetwork = (
  caller: KnowledgeCaller,
  { cursor, limit, folderId, q = "" }: KnowledgeNetworkInput,
): Result<Page<KnowledgeEdge>> =>
  reading(() => {
    const page = pageRows<PairRow>(
      `WITH ${VISIBLE_ITEMS}, decisions AS (
         SELECT COALESCE(v.successor, v.id) AS a, CASE WHEN v.successor IS NULL THEN v.exception_for ELSE v.id END AS b,
           CASE WHEN v.successor IS NULL THEN 'exception' ELSE 'supersedes' END AS label
         FROM visible_items v WHERE v.successor IS NOT NULL
           OR (v.exception_for IS NOT NULL AND v.status = 'current' AND v.valid_until > ${SQL_NOW}))
       SELECT decisions.a, decisions.b, decisions.label FROM decisions
       CROSS JOIN visible_items x ON x.id = decisions.a CROSS JOIN visible_items y ON y.id = decisions.b
       WHERE instr(lower(x.name || ' ' || x.slug || ' ' || y.name || ' ' || y.slug), lower($q)) > 0
         ${folderId ? `AND (${filedIn("x", folderId)} OR ${filedIn("y", folderId)})` : ""}`,
      { ...accessBindings(caller), q, folder: folderId ?? null },
      "decisions.label, decisions.a, decisions.b",
      { cursor, limit },
    );
    const items = findItems(
      caller,
      page.items.flatMap(({ a, b }) => [a, b]),
    );
    const edges = page.items.flatMap(({ a, b, label }) => {
      const [from, to] = [items.get(a), items.get(b)];
      return from && to
        ? [{ from: itemView(from), to: itemView(to), relation: label as KnowledgeEdge["relation"] }]
        : [];
    });
    return ok({ ...page, items: edges });
  });
