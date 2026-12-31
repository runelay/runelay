import type { AssistInput, ContextHitView, KnowledgeKind, MemoryFolderView } from "@runelay/shared";
import { db } from "@/db/connection";
import { SNIPPET_TOKENS } from "@/modules/context/constants/context.constants";
import { FTS_RANK, MEMORY_DETAILS, memoryFolderJoin } from "@/modules/context/repositories/context.repository";
import type { AssistCandidate } from "@/modules/context/types/assist.types";
import { accessBindings, type Bindings } from "@/modules/knowledge/repositories/item.repository";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { activeMemory, filedIn, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { memoryVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { semanticWindow } from "@/shared/utils/semantic-search";

const MAX_LINKS = 128;
const MAX_LEADS = 64;
const EXACT_HITS = 10;
const OPENING_CHARS = 1_000;

export interface AssistScope {
  folder: Pick<MemoryFolderView, "id" | "parentId"> | null;
  project: boolean;
  others: string[] | null;
}

const scopeSql = ({ folder, project, others }: AssistScope) => {
  if (folder && project) return " AND (m.folder_id = $folder OR m.folder_id = $parent OR m.folder_id IS NULL)";
  if (folder) return ` AND ${filedIn("m", folder.id)}`;
  return others ? " AND (m.folder_id IS NULL OR m.folder_id NOT IN (SELECT value FROM json_each($others)))" : "";
};

const bindingsOf = (caller: KnowledgeCaller, { folder, others }: AssistScope): Bindings => ({
  ...accessBindings(caller),
  folder: folder?.id ?? null,
  parent: folder?.parentId ?? null,
  others: JSON.stringify(others ?? []),
});

export const findLinkedItems = (caller: KnowledgeCaller, { sources }: AssistInput, scope: AssistScope) =>
  sources.length === 0
    ? []
    : db
        .query<{ kind: KnowledgeKind; slug: string }, Bindings>(
          `WITH ${VISIBLE_ITEMS}
           SELECT DISTINCT sc.kind, sc.slug FROM source_context sc
           JOIN visible_items m ON m.kind = sc.kind AND m.slug = sc.slug AND m.enabled = 1
           JOIN sources s ON s.organization_id = sc.organization_id AND s.name = sc.source_name
           WHERE s.organization_id = $organization AND (s.owner_user_id IS NULL OR s.owner_user_id = $viewer)
             AND s.enabled = 1 AND s.name IN (SELECT value FROM json_each($sources))${scopeSql(scope)}
           ORDER BY sc.kind, sc.slug LIMIT ${MAX_LINKS}`,
        )
        .all({ ...bindingsOf(caller, scope), sources: JSON.stringify(sources) });

export const findReplacements = (caller: KnowledgeCaller, terms: string, scope: AssistScope) =>
  !terms ||
  !db
    .query("SELECT 1 FROM knowledge_items WHERE organization_id = ? AND successor IS NOT NULL LIMIT 1")
    .get(caller.organizationId)
    ? []
    : db
        .query<{ current: string; slug: string; name: string; excerpt: string }, Bindings>(
          `WITH RECURSIVE ${VISIBLE_ITEMS},
           leads AS MATERIALIZED (
             SELECT m.id, m.slug, m.name, m.successor, snippet(memories_fts, 3, '', '', '...', 40) AS excerpt,
               memories_fts.rank AS relevance
             FROM memories_fts CROSS JOIN visible_items m
               ON m.slug = memories_fts.slug AND m.organization_id = memories_fts.organization_id
             WHERE m.kind = 'memory' AND m.status = 'superseded' AND m.successor IS NOT NULL
               AND memories_fts.organization_id = $organization AND memories_fts MATCH $terms${scopeSql(scope)}
             ORDER BY relevance, m.slug LIMIT ${MAX_LEADS}),
           chain(root, id) AS (
             SELECT id, successor FROM leads
             UNION
             SELECT c.root, v.successor FROM chain c JOIN visible_items v ON v.id = c.id
             WHERE v.kind = 'memory' AND v.status = 'superseded' AND v.successor IS NOT NULL)
           SELECT v.slug AS current, l.slug, l.name, l.excerpt FROM chain c JOIN leads l ON l.id = c.root
           JOIN visible_items v ON v.id = c.id WHERE v.kind = 'memory' AND v.status = 'current'`,
        )
        .all({ ...bindingsOf(caller, scope), terms });

const hitsOf = (kind: KnowledgeKind, scope: AssistScope) => {
  const memories = kind === "memory";
  const table = memories ? "memories" : "skills";
  const index = `${table}_fts`;
  const details = memories
    ? MEMORY_DETAILS
    : "NULL AS type, NULL AS folderId, NULL AS folder, m.updated_at AS updatedAt";
  const join = memories ? memoryFolderJoin("$viewer") : "";
  const active = activeMemory("m", {
    project: scope.folder ? "$folder" : "NULL",
    everywhere: !scope.folder && !scope.others,
  });
  const visible = memories
    ? `${memoryVisibleTo("m", "$viewer")} AND ${active}${scopeSql(scope)}`
    : "m.enabled = 1 AND (m.owner_user_id IS NULL OR m.owner_user_id = $viewer)";
  const order = memories ? "m.pinned DESC, m.updated_at DESC, m.slug" : "m.updated_at DESC, m.slug";
  const columns = (snippet: string, rank: string) =>
    `SELECT '${kind}' AS kind, m.slug, m.name, m.description, ${snippet} AS snippet, ${details}, ${rank} AS rank`;
  return {
    matching: `SELECT * FROM (
      ${columns(`snippet(${index}, 3, '**', '**', '...', ${SNIPPET_TOKENS})`, `${index}.rank`)}
      FROM ${index} CROSS JOIN ${table} m ON m.organization_id = ${index}.organization_id AND m.slug = ${index}.slug
      ${join}
      WHERE ${index} MATCH $terms AND ${index}.rank MATCH '${FTS_RANK}' AND ${index}.organization_id = $organization
        AND ${visible} ORDER BY rank LIMIT ${semanticWindow})`,
    direct: (filter: string, limit: number) => `SELECT * FROM (
      ${columns(`substr(m.body, 1, ${OPENING_CHARS})`, `ROW_NUMBER() OVER (ORDER BY ${order})`)}
      FROM ${table} m ${join}
      WHERE m.organization_id = $organization AND ${visible} AND ${filter} ORDER BY rank LIMIT ${limit})`,
  };
};

export const findCandidates = (
  caller: KnowledgeCaller,
  intent: string,
  terms: string,
  linked: { kind: KnowledgeKind; slug: string }[],
  scope: AssistScope,
): AssistCandidate[] => {
  const kinds: KnowledgeKind[] = scope.folder && !scope.project ? ["memory"] : ["memory", "skill"];
  const parts = kinds.flatMap((kind) => {
    const hits = hitsOf(kind, scope);
    return [
      hits.direct("(m.slug = $intent COLLATE NOCASE OR m.name = $intent COLLATE NOCASE)", EXACT_HITS),
      ...(terms ? [hits.matching] : []),
      ...(linked.some((item) => item.kind === kind)
        ? [
            hits.direct(
              `m.slug IN (SELECT value ->> 'slug' FROM json_each($linked) WHERE value ->> 'kind' = '${kind}')`,
              semanticWindow,
            ),
          ]
        : []),
    ];
  });
  return db
    .query<ContextHitView & Omit<AssistCandidate, "hit">, Bindings>(
      `SELECT h.kind, h.slug, h.name, h.description, h.snippet, h.type, h.folderId, h.folder, h.updatedAt,
         k.id, k.revision, k.confirmed_at AS confirmedAt, k.topic, k.signal, k.exception_for AS exceptionFor
       FROM (${parts.join(" UNION ALL ")}) h
       JOIN knowledge_items k ON k.organization_id = $organization AND k.kind = h.kind AND k.slug = h.slug
       ORDER BY h.rank, h.slug`,
    )
    .all({ ...bindingsOf(caller, scope), intent, terms, linked: JSON.stringify(linked) })
    .map(({ id, revision, confirmedAt, topic, signal, exceptionFor, ...hit }) => ({
      id,
      revision,
      confirmedAt,
      topic,
      signal,
      exceptionFor,
      hit,
    }));
};
