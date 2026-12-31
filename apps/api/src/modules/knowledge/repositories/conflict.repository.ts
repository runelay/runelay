import type { KnowledgeConflictsInput } from "@runelay/shared";
import { db } from "@/db/connection";
import { accessBindings, type Bindings, findItems, pageRows } from "@/modules/knowledge/repositories/item.repository";
import type { ConflictSideRow, KnowledgeCaller, PairRow, PlaceRow } from "@/modules/knowledge/types/knowledge.types";
import { BY_AGENT, filedIn, memberField, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { SQL_NOW } from "@/shared/constants/sql.constants";

type ConflictFilter = Omit<KnowledgeConflictsInput, "cursor" | "limit">;

const CANDIDATES = `candidates AS MATERIALIZED (
  SELECT organization_id, id, revision, folder_id, owner_user_id, slug, name,
    COALESCE(title_stamp, lower(trim(name))) AS title, body_stamp, topic, signal, slug IS NOT $slug AS preference
  FROM visible_items
  WHERE kind = 'memory' AND status IN ('current', 'review') AND exception_for IS NULL
    AND (valid_until IS NULL OR valid_until > ${SQL_NOW}))`;

const ALIKE = `x.folder_id IS y.folder_id AND x.owner_user_id IS y.owner_user_id
  AND (x.title = y.title OR x.body_stamp = y.body_stamp OR (x.topic = y.topic AND x.signal <> y.signal))`;

const OPEN = `NOT EXISTS (SELECT 1 FROM knowledge_dismissals d
  WHERE d.organization_id = x.organization_id AND d.item_id = x.id AND d.other_id = y.id
    AND d.item_revision = x.revision AND d.other_revision = y.revision)`;

const suggested = (caller: KnowledgeCaller, { slug, reason, folderId, q }: ConflictFilter) => {
  const filters = [
    slug && "(x.slug = $slug OR y.slug = $slug)",
    reason && "(pairs.priority = 1) = $conflict",
    folderId && filedIn("x", folderId),
    q && "instr(lower(x.name || ' ' || x.slug || ' ' || y.name || ' ' || y.slug), lower($q)) > 0",
  ].filter(Boolean);
  const sql = `WITH ${VISIBLE_ITEMS}, ${CANDIDATES},
    suggestions AS (
      SELECT id, FIRST_VALUE(id) OVER (PARTITION BY folder_id, owner_user_id, title ORDER BY preference, id) AS other,
        3 AS priority FROM candidates
      UNION ALL
      SELECT id, FIRST_VALUE(id) OVER (PARTITION BY folder_id, owner_user_id, body_stamp ORDER BY preference, id), 2
      FROM candidates WHERE body_stamp IS NOT NULL
      UNION ALL
      SELECT id, CASE WHEN signal <> first_signal THEN first_id WHEN signal <> last_signal THEN last_id END, 1
      FROM (
        SELECT id, signal, FIRST_VALUE(signal) OVER same AS first_signal, FIRST_VALUE(id) OVER same AS first_id,
          LAST_VALUE(signal) OVER same AS last_signal, LAST_VALUE(id) OVER same AS last_id
        FROM candidates WHERE topic IS NOT NULL AND signal IS NOT NULL
        WINDOW same AS (PARTITION BY folder_id, owner_user_id, topic ORDER BY signal, preference, id
          ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING))),
    pairs AS (
      SELECT MIN(id, other) AS a, MAX(id, other) AS b, MIN(priority) AS priority
      FROM suggestions WHERE id <> other GROUP BY MIN(id, other), MAX(id, other))
    SELECT pairs.a, pairs.b, pairs.priority,
      CASE pairs.priority WHEN 1 THEN 'conflict' WHEN 2 THEN 'duplicate' ELSE 'similar_title' END AS label
    FROM pairs CROSS JOIN candidates x ON x.id = pairs.a CROSS JOIN candidates y ON y.id = pairs.b
    WHERE ${[OPEN, ...filters].join(" AND ")}`;
  const bindings: Bindings = {
    ...accessBindings(caller),
    slug: slug ?? null,
    conflict: reason === "conflict" ? 1 : 0,
    folder: folderId ?? null,
    q: q ?? "",
  };
  return { sql, bindings };
};

export const pageConflicts = (caller: KnowledgeCaller, { cursor, limit, ...filter }: KnowledgeConflictsInput) => {
  const { sql, bindings } = suggested(caller, filter);
  return pageRows<PairRow>(sql, bindings, "pairs.priority, pairs.a, pairs.b", { cursor, limit });
};

export const findConflict = (caller: KnowledgeCaller, first: string, second: string) => {
  const [a, b] = [first, second].sort();
  return db
    .query<PairRow, Bindings>(
      `WITH ${VISIBLE_ITEMS}, ${CANDIDATES}
       SELECT x.id AS a, y.id AS b, CASE WHEN x.topic = y.topic AND x.signal <> y.signal THEN 'conflict'
         WHEN x.body_stamp = y.body_stamp THEN 'duplicate' ELSE 'similar_title' END AS label
       FROM candidates x JOIN candidates y WHERE x.id = $a AND y.id = $b AND x.id < y.id AND ${ALIKE} AND ${OPEN}`,
    )
    .get({ ...accessBindings(caller), slug: null, a: a ?? "", b: b ?? "" });
};

export const findConflictPlace = (caller: KnowledgeCaller, { a, b }: PairRow, filter: ConflictFilter) => {
  const { sql, bindings } = suggested(caller, filter);
  return db
    .query<PlaceRow, Bindings>(
      `SELECT * FROM (
         SELECT a, b, ROW_NUMBER() OVER listed AS position, COUNT(*) OVER () AS total,
           LAG(a) OVER listed AS beforeA, LAG(b) OVER listed AS beforeB,
           LEAD(a) OVER listed AS afterA, LEAD(b) OVER listed AS afterB
         FROM (${sql}) WINDOW listed AS (ORDER BY priority, a, b))
       WHERE (a = $a AND b = $b) OR position = 1 ORDER BY position DESC LIMIT 1`,
    )
    .get({ ...bindings, a, b });
};

export const saveDismissal = (caller: KnowledgeCaller, a: string, b: string) =>
  db
    .query(
      `INSERT INTO knowledge_dismissals (organization_id, item_id, other_id, item_revision, other_revision)
       WITH ${VISIBLE_ITEMS}, ${CANDIDATES}
       SELECT x.organization_id, x.id, y.id, x.revision, y.revision FROM candidates x JOIN candidates y
       WHERE x.id = $a AND y.id = $b AND ${ALIKE}
       ON CONFLICT(organization_id, item_id, other_id) DO UPDATE
         SET item_revision = excluded.item_revision, other_revision = excluded.other_revision`,
    )
    .run({ ...accessBindings(caller), slug: null, a, b }).changes;

export const loadConflictSides = (caller: KnowledgeCaller, pairs: PairRow[]) => {
  const ids = [...new Set(pairs.flatMap(({ a, b }) => [a, b]))];
  const items = findItems(caller, ids);
  const sides = db
    .query<ConflictSideRow, Bindings>(
      `WITH ${VISIBLE_ITEMS}
       SELECT v.id, v.updated_at AS updatedAt, m.body,
         ${memberField("name", "v.organization_id", "e.actor_id")} AS editorName, ${BY_AGENT} AS editedByAgent
       FROM visible_items v
       JOIN memories m ON v.kind = 'memory' AND m.organization_id = v.organization_id AND m.slug = v.slug
       LEFT JOIN knowledge_events e ON e.id = (
         SELECT last.id FROM knowledge_events last
         WHERE last.organization_id = v.organization_id AND last.item_id = v.id AND last.audience = v.audience
           AND last.event IN ('created', 'edited') ORDER BY last.at DESC, last.id DESC LIMIT 1)
       WHERE v.id IN (SELECT value FROM json_each($ids))`,
    )
    .all({ ...accessBindings(caller), ids: JSON.stringify(ids) });
  return new Map(
    sides.flatMap(({ id, body, editedByAgent, ...side }) => {
      const item = items.get(id);
      return item ? [[id, { item, body, shown: { ...side, editedByAgent: editedByAgent === 1 } }] as const] : [];
    }),
  );
};
