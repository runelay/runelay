import type { KnowledgeInsights, KnowledgeTimelineInput } from "@runelay/shared";
import { db } from "@/db/connection";
import { accessBindings, type Bindings, pageRows } from "@/modules/knowledge/repositories/item.repository";
import type { EventRow, KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { BY_AGENT, filedIn, memberField, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";

const HIGHLIGHTS = 8;
const DAY_MS = 86_400_000;

export interface Period {
  since: string;
  until: string;
}

export const periodOf = (days: number, endingDaysAgo = 0): Period => {
  const end = (Math.floor(Date.now() / DAY_MS) + 1 - endingDaysAgo) * DAY_MS;
  return { since: new Date(end - days * DAY_MS).toISOString(), until: new Date(end).toISOString() };
};

const HISTORY = `${VISIBLE_ITEMS}, history AS (
  SELECT e.id, e.at, e.event, v.kind, v.slug, v.name, v.folder_id, v.owner_user_id, e.revision, e.origin, e.outcome,
    e.actor_id, ${BY_AGENT} AS byAgent
  FROM knowledge_events e LEFT JOIN visible_items v ON v.id = e.item_id AND v.audience = e.audience
  WHERE e.organization_id = $organization AND e.at >= $since AND e.at < $until AND (
    (e.event IN ('created', 'edited', 'decision') AND v.id IS NOT NULL)
    OR (e.event = 'review' AND e.actor_id = $viewer AND e.outcome IN ('approved', 'rejected')
      AND (e.item_id IS NULL OR v.id IS NOT NULL))))`;

const TIMELINE = `WITH ${HISTORY}
  SELECT h.id, h.at, h.event, h.kind, h.slug, h.name, h.revision, h.origin, h.outcome, h.byAgent,
    ${memberField("id", "$organization", "h.actor_id")} AS actorId,
    ${memberField("name", "$organization", "h.actor_id")} AS actorName,
    ${memberField("image", "$organization", "h.actor_id")} AS actorImage
  FROM history h`;

export const pageTimeline = (
  caller: KnowledgeCaller,
  { scope, event, kind, folderId, slug, memberIds, q, days, cursor, limit }: KnowledgeTimelineInput,
) => {
  const filters = [
    "1",
    scope && "h.kind = 'memory' AND h.event IN ('created', 'edited', 'decision')",
    event && "h.event = $event",
    kind && "h.kind = $kind",
    folderId && `h.kind = 'memory' AND ${filedIn("h", folderId)}`,
    slug && "h.slug = $slug",
    memberIds &&
      `h.actor_id IN (SELECT userId FROM member WHERE organizationId = $organization
        AND userId IN (SELECT value FROM json_each($members)))`,
    q && "instr(lower(COALESCE(h.name, '') || ' ' || COALESCE(h.slug, '')), lower($q)) > 0",
  ].filter(Boolean);
  return pageRows<EventRow>(
    `${TIMELINE} WHERE ${filters.join(" AND ")}`,
    {
      ...accessBindings(caller),
      ...periodOf(days),
      event: event ?? null,
      kind: kind ?? null,
      folder: folderId ?? null,
      slug: slug ?? null,
      members: JSON.stringify(memberIds ?? []),
      q: q ?? "",
    },
    "h.at DESC, h.id DESC",
    { cursor, limit },
  );
};

export const listHighlights = (caller: KnowledgeCaller, period: Period) =>
  db
    .query<EventRow, Bindings>(`${TIMELINE} ORDER BY h.at DESC, h.id DESC LIMIT ${HIGHLIGHTS}`)
    .all({ ...accessBindings(caller), ...period });

export const countChanges = (caller: KnowledgeCaller, period: Period) =>
  db
    .query<{ created: number; edits: number }, Bindings>(
      `WITH ${HISTORY}
       SELECT COUNT(*) FILTER (WHERE event = 'created') AS created,
         COUNT(*) FILTER (WHERE event IN ('edited', 'decision')) AS edits
       FROM history WHERE kind = 'memory'`,
    )
    .get({ ...accessBindings(caller), ...period }) ?? { created: 0, edits: 0 };

export const listDailyFlow = (caller: KnowledgeCaller, days: number, period: Period): KnowledgeInsights["flow"] => {
  const rows = db
    .query<KnowledgeInsights["flow"][number], Bindings>(
      `WITH ${HISTORY}
       SELECT substr(at, 1, 10) AS date,
         COUNT(*) FILTER (WHERE event = 'created' AND owner_user_id IS NOT NULL) AS private,
         COUNT(*) FILTER (WHERE event = 'created' AND owner_user_id IS NULL) AS shared,
         COUNT(*) FILTER (WHERE event IN ('edited', 'decision')) AS edits
       FROM history WHERE kind = 'memory' GROUP BY date`,
    )
    .all({ ...accessBindings(caller), ...period });
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const start = Date.parse(period.since);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start + index * DAY_MS).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, private: 0, shared: 0, edits: 0 };
  });
};
