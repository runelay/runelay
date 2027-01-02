import type { SkillFileView, SkillRequirement, SkillSnapshot } from "@runelay/shared";
import { db } from "@/db/connection";
import type { KnowledgeCaller, SkillVersionRow, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { BY_AGENT, memberField } from "@/modules/knowledge/utils/access-sql";
import { skillVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { visibleTo } from "@/shared/utils/visibility";

const MAX_REQUIREMENTS = 16;
const MAX_LINKED_SOURCES = 32;

export const pageVersions = (
  { organizationId }: KnowledgeCaller,
  { id, audience }: StoredItem,
  limit: number,
  cursor: number,
) => {
  const total =
    db
      .query<{ total: number }, [string, string, number]>(
        `SELECT COUNT(*) AS total FROM knowledge_skill_versions
         WHERE organization_id = ? AND item_id = ? AND audience = ?`,
      )
      .get(organizationId, id, audience)?.total ?? 0;
  const rows = db
    .query<SkillVersionRow, [string, string, number, number, number]>(
      `SELECT v.revision, v.name, v.description, v.updated_at AS updatedAt,
         (SELECT COUNT(*) FROM knowledge_skill_files f WHERE f.organization_id = v.organization_id
           AND f.item_id = v.item_id AND f.revision = v.revision) AS fileCount,
         ${memberField("name", "v.organization_id", "e.actor_id")} AS editorName, ${BY_AGENT} AS editedByAgent
       FROM knowledge_skill_versions v LEFT JOIN knowledge_events e ON e.id = (
         SELECT MAX(last.id) FROM knowledge_events last WHERE last.organization_id = v.organization_id
           AND last.item_id = v.item_id AND last.audience = v.audience AND last.revision = v.revision
           AND last.event IN ('created', 'edited'))
       WHERE v.organization_id = ? AND v.item_id = ? AND v.audience = ?
       ORDER BY v.revision DESC LIMIT ? OFFSET ?`,
    )
    .all(organizationId, id, audience, limit, cursor);
  return { rows, total };
};

export const findVersion = (organizationId: string, { id, audience }: StoredItem, revision: number) =>
  db
    .query<Omit<SkillSnapshot, "files"> & { size: number }, [string, string, number, number]>(
      `SELECT v.revision, v.name, v.description, v.body, (SELECT COALESCE(SUM(length(CAST(f.content AS BLOB))), 0)
         FROM knowledge_skill_files f WHERE f.organization_id = v.organization_id AND f.item_id = v.item_id
           AND f.revision = v.revision) AS size
       FROM knowledge_skill_versions v
       WHERE v.organization_id = ? AND v.item_id = ? AND v.audience = ? AND v.revision = ?`,
    )
    .get(organizationId, id, audience, revision);

export const findVersionFiles = (organizationId: string, { id }: StoredItem, revision: number) =>
  db
    .query<SkillFileView, [string, string, number]>(
      `SELECT path, content FROM knowledge_skill_files
       WHERE organization_id = ? AND item_id = ? AND revision = ? ORDER BY path`,
    )
    .all(organizationId, id, revision);

const declaredOperations = (body: string) =>
  body
    .split("\n")
    .flatMap(
      (line) =>
        line
          .trim()
          .match(/^requires:(.*)$/)?.[1]
          ?.split(",") ?? [],
    )
    .map((name) => name.trim())
    .filter((name) => /^[\w.-]{1,150}$/.test(name))
    .slice(0, MAX_REQUIREMENTS);

const sourceOf = (operation: string) => operation.split(".")[0] ?? operation;

export const findRequirements = (
  { organizationId, viewerId }: KnowledgeCaller,
  { slug }: StoredItem,
  openTools: (source: string) => string[] | null,
): SkillRequirement[] => {
  const body =
    db
      .query<{ body: string }, [string, string, string | null]>(
        `SELECT body FROM skills WHERE organization_id = ? AND slug = ? AND ${skillVisibleTo("skills")}`,
      )
      .get(organizationId, slug, viewerId)?.body ?? "";
  const operations = new Set(declaredOperations(body));
  const linked = db
    .query<{ name: string }, [string, string, string | null, number]>(
      `SELECT s.name FROM source_context sc
       JOIN sources s ON s.organization_id = sc.organization_id AND s.name = sc.source_name
       WHERE sc.organization_id = ? AND sc.kind = 'skill' AND sc.slug = ? AND ${visibleTo("s")}
       ORDER BY s.name LIMIT ?`,
    )
    .all(organizationId, slug, viewerId, MAX_LINKED_SOURCES);
  for (const { name } of linked) {
    if (![...operations].some((operation) => sourceOf(operation) === name)) operations.add(name);
  }
  if (operations.size === 0) return [];
  const statuses = new Map(
    db
      .query<{ name: string; status: string }, [string, string | null, string]>(
        `SELECT name, CASE WHEN enabled = 0 THEN 'disabled' ELSE status END AS status FROM sources
         WHERE organization_id = ? AND ${visibleTo("sources")} AND name IN (SELECT value FROM json_each(?))`,
      )
      .all(organizationId, viewerId, JSON.stringify([...operations].map(sourceOf)))
      .map(({ name, status }) => [name, status]),
  );
  return [...operations].sort().map((operation) => {
    const source = sourceOf(operation);
    const status = statuses.get(source) ?? "missing";
    if (status !== "ok" || operation === source) return { operation, connection: status };
    const tools = openTools(source);
    if (!tools) return { operation, connection: "idle" };
    return { operation, connection: tools.includes(operation.slice(source.length + 1)) ? "ok" : "missing" };
  });
};
