import type { SQLQueryBindings } from "bun:sqlite";
import { attemptSync, type ContextHitView, type ContextSearchInput, fail, ok, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { SNIPPET_TOKENS } from "@/modules/context/constants/context.constants";
import type {
  BriefSources,
  MemoryIndexRow,
  PinnedMemoryRow,
  SkillIndexRow,
} from "@/modules/context/types/context.types";
import { activeMemory } from "@/modules/knowledge/utils/access-sql";
import { AGENT_OR_FOLDER_MESSAGE, folderScope } from "@/modules/memory-folders/constants/memory-folder.constants";
import { readFolders } from "@/modules/memory-folders/repositories/memory-folder.repository";
import { loadAgentFolders } from "@/modules/memory-folders/services/agent-folder.service";
import { resolveMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import { folderVisibleTo, memoryVisibleTo, skillVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { contextFallbacks, contextQuery, toFtsQuery } from "@/shared/utils/fts-query";
import { rerank, semanticQuery, semanticWindow } from "@/shared/utils/semantic-search";

const FOLDER_DETAILS = `f.id AS folderId,
    CASE WHEN p.id IS NULL THEN f.name ELSE p.name || ' / ' || f.name END AS folder, m.updated_at AS updatedAt`;

export const MEMORY_DETAILS = `m.type, ${FOLDER_DETAILS}`;

export const SKILL_DETAILS = `NULL AS type, ${FOLDER_DETAILS}`;

export const memoryFolderJoin = (
  viewer = "?",
) => `LEFT JOIN memory_folders f ON f.organization_id = m.organization_id AND f.id = m.folder_id
    AND ${folderVisibleTo("f", viewer)}
  LEFT JOIN memory_folders p ON p.organization_id = f.organization_id AND p.id = f.parent_id`;

const HIT_COLUMNS = "kind, slug, name, description, snippet, type, folderId, folder, updatedAt";

export const FTS_RANK = "bm25(4, 6, 3, 1)";

const MEMORY_HITS = `SELECT 'memory' AS kind, memories_fts.slug, memories_fts.name, memories_fts.description,
    snippet(memories_fts, ?, '**', '**', '...', ${SNIPPET_TOKENS}) AS snippet, ${MEMORY_DETAILS},
    memories_fts.rank AS rank
  FROM memories_fts CROSS JOIN memories m ON m.organization_id = memories_fts.organization_id AND m.slug = memories_fts.slug
  ${memoryFolderJoin()}
  WHERE memories_fts MATCH ? AND memories_fts.rank MATCH '${FTS_RANK}' AND memories_fts.organization_id = ? AND ${memoryVisibleTo("m")}
    AND ${activeMemory("m")}`;

const SKILL_HITS = `SELECT 'skill' AS kind, skills_fts.slug, skills_fts.name, skills_fts.description,
    snippet(skills_fts, ?, '**', '**', '...', ${SNIPPET_TOKENS}) AS snippet, ${SKILL_DETAILS},
    skills_fts.rank AS rank
  FROM skills_fts CROSS JOIN skills m ON m.organization_id = skills_fts.organization_id AND m.slug = skills_fts.slug
  ${memoryFolderJoin()}
  WHERE skills_fts MATCH ? AND skills_fts.rank MATCH '${FTS_RANK}' AND skills_fts.organization_id = ? AND m.enabled = 1 AND ${skillVisibleTo("m")}`;

const OUTSIDE_FOLDERS = "AND (m.folder_id IS NULL OR m.folder_id NOT IN (SELECT value FROM json_each(?)))";

const FOLDER_MEMORIES = `SELECT 'memory' AS kind, m.slug, m.name, m.description, '' AS snippet, ${MEMORY_DETAILS}
  FROM memories m ${memoryFolderJoin()}
  WHERE m.organization_id = ? AND ${memoryVisibleTo("m")} AND ${folderScope("m")} AND ${activeMemory("m")}
  ORDER BY m.pinned DESC, m.updated_at DESC LIMIT ?`;

const FOLDER_SKILLS = `SELECT 'skill' AS kind, m.slug, m.name, m.description, '' AS snippet, ${SKILL_DETAILS}
  FROM skills m ${memoryFolderJoin()}
  WHERE m.organization_id = ? AND ${skillVisibleTo("m")} AND ${folderScope("m")} AND m.enabled = 1
  ORDER BY m.name, m.slug LIMIT ?`;

const listFolderItems = (
  organizationId: string,
  folderId: string,
  limit: number,
  viewerId: string | null,
  kind: ContextSearchInput["kind"],
): Result<ContextHitView[]> =>
  attemptSync(() => {
    const list = (sql: string, count: number) =>
      db
        .query<ContextHitView, SQLQueryBindings[]>(sql)
        .all(viewerId, organizationId, viewerId, folderId, organizationId, folderId, count);
    const memories = kind === "skill" ? [] : list(FOLDER_MEMORIES, limit);
    const room = limit - memories.length;
    return kind === "memory" || room <= 0 ? memories : [...memories, ...list(FOLDER_SKILLS, room)];
  }, "STORAGE_FAILED");

export const relatedMemories = (
  organizationId: string,
  query: string,
  viewerId: string | null,
  limit: number,
  agent?: string,
): Result<ContextHitView[]> => {
  const agents = agent === undefined ? null : loadAgentFolders(organizationId, agent);
  if (agents?.error) return agents;
  return attemptSync(
    () =>
      db
        .query<ContextHitView, SQLQueryBindings[]>(
          `SELECT ${HIT_COLUMNS} FROM (${MEMORY_HITS} ${OUTSIDE_FOLDERS} ORDER BY rank LIMIT ?)`,
        )
        .all(
          -1,
          viewerId,
          toFtsQuery(query, "OR"),
          organizationId,
          viewerId,
          JSON.stringify(agents?.data?.others ?? []),
          limit,
        ),
    "STORAGE_FAILED",
  );
};

const MIN_RANK_CANDIDATES = 8;

export const searchContext = (
  organizationId: string,
  { query, kind, limit, folder, agent }: ContextSearchInput,
  viewerId: string | null = null,
  perKind = limit,
): Result<ContextHitView[]> => {
  if (folder && agent) return fail("INVALID_INPUT", AGENT_OR_FOLDER_MESSAGE);
  const agents = agent ? loadAgentFolders(organizationId, agent) : null;
  if (agents?.error) return agents;
  const scope = folder ? resolveMemoryFolder(organizationId, folder, viewerId) : null;
  if (scope?.error) return scope;
  const match = contextQuery(query);
  const folderId = scope?.data?.id ?? (match ? undefined : agents?.data?.own?.id);
  if (folderId && !match) return listFolderItems(organizationId, folderId, limit, viewerId, kind);
  if (!match) return ok([]);
  const scoped = folderId ? `AND ${folderScope("m")}` : OUTSIDE_FOLDERS;
  const scopeParams = folderId ? [folderId, organizationId, folderId] : [JSON.stringify(agents?.data?.others ?? [])];
  const parts = [...(kind !== "skill" ? [MEMORY_HITS] : []), ...(kind !== "memory" ? [SKILL_HITS] : [])].map(
    (hits) => `${hits} ${scoped}`,
  );
  const params = (terms: string, count: number, column: number): SQLQueryBindings[] =>
    parts.flatMap(() => [
      column,
      viewerId,
      terms,
      organizationId,
      viewerId,
      ...scopeParams,
      Math.max(count, MIN_RANK_CANDIDATES),
    ]);
  const ranked = parts.map((part) => `SELECT * FROM (${part} ORDER BY rank LIMIT ?)`);
  return attemptSync(() => {
    const statement = db.query<ContextHitView, SQLQueryBindings[]>(
      `SELECT ${HIT_COLUMNS} FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY kind ORDER BY
           (name = ? COLLATE NOCASE OR slug = ? COLLATE NOCASE) DESC, rank) AS position
         FROM (${ranked.join(" UNION ALL ")})
       ) WHERE position <= ? ORDER BY position, kind LIMIT ?`,
    );
    const run = (terms: string, count = perKind, total = limit, column = -1) =>
      statement.all(query, query, ...params(terms, count, column), count, total);
    const hits = run(match);
    if (hits.length) return hits;
    const semantic = semanticQuery(query);
    const count = Math.max(perKind, semanticWindow);
    for (const fallback of contextFallbacks(query, semantic)) {
      const related = semantic ? run(fallback, count, count * parts.length, 3) : run(fallback);
      if (related.length) return semantic ? rerank(related, semantic.vector, perKind, limit) : related;
    }
    return [];
  }, "STORAGE_FAILED");
};

export const memoryBodies = (
  organizationId: string,
  slugs: string[],
  viewerId: string | null = null,
): Result<Map<string, string>> =>
  slugs.length === 0
    ? ok(new Map())
    : attemptSync(
        () =>
          new Map(
            db
              .query<{ slug: string; body: string }, (string | null)[]>(
                `SELECT slug, body FROM memories WHERE organization_id = ? AND slug IN (${slugs.map(() => "?").join(", ")})
                   AND ${memoryVisibleTo("memories")}`,
              )
              .all(organizationId, ...slugs, viewerId)
              .map(({ slug, body }) => [slug, body]),
          ),
        "STORAGE_FAILED",
      );

const PINNED_SQL = `SELECT slug, name, description FROM memories
  WHERE organization_id = ? AND pinned = 1 AND ${memoryVisibleTo("memories")} ORDER BY name, slug`;

export const listPinnedMemories = (organizationId: string, viewerId: string | null = null): Result<PinnedMemoryRow[]> =>
  attemptSync(
    () => db.query<PinnedMemoryRow, [string, string | null]>(PINNED_SQL).all(organizationId, viewerId),
    "STORAGE_FAILED",
  );

export const loadBriefSources = (organizationId: string, viewerId: string | null = null): Result<BriefSources> =>
  attemptSync(
    () => ({
      folders: readFolders(organizationId, viewerId),
      pinned: db.query<PinnedMemoryRow, [string, string | null]>(PINNED_SQL).all(organizationId, viewerId),
      memories: db
        .query<MemoryIndexRow, [string, string | null]>(
          `SELECT slug, name, description, type, folder_id AS folderId FROM memories
           WHERE organization_id = ? AND pinned = 0 AND ${memoryVisibleTo("memories")} AND ${activeMemory("memories")}
           ORDER BY CASE type WHEN 'feedback' THEN 0 WHEN 'user' THEN 1 WHEN 'project' THEN 2 ELSE 3 END, updated_at DESC`,
        )
        .all(organizationId, viewerId),
      skills: db
        .query<SkillIndexRow, [string, string | null]>(
          `SELECT slug, name, description, folder_id AS folderId FROM skills
           WHERE organization_id = ? AND enabled = 1 AND ${skillVisibleTo("skills")} ORDER BY name`,
        )
        .all(organizationId, viewerId),
    }),
    "STORAGE_FAILED",
  );
