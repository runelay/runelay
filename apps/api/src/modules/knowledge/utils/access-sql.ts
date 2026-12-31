import { MEMORY_FOLDER_NONE } from "@runelay/shared";
import { memoryVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { SQL_NOW } from "@/shared/constants/sql.constants";

const ITEM_COLUMNS = `k.organization_id, k.id, k.slug, k.kind, k.revision, k.audience, k.status, k.confirmed_at,
  k.confirmed_by, k.valid_until, k.successor, k.exception_for, k.rationale, k.title_stamp, k.body_stamp, k.topic, k.signal`;

export const VISIBLE_ITEMS = `visible_items AS NOT MATERIALIZED (
  SELECT ${ITEM_COLUMNS}, m.name, m.owner_user_id, m.folder_id, m.pinned, 1 AS enabled, m.updated_at
  FROM memories m JOIN knowledge_items k
    ON k.organization_id = m.organization_id AND k.kind = 'memory' AND k.slug = m.slug
  WHERE m.organization_id = $organization AND ${memoryVisibleTo("m", "$viewer")}
  UNION ALL
  SELECT ${ITEM_COLUMNS}, s.name, s.owner_user_id, NULL AS folder_id, 0 AS pinned, s.enabled, s.updated_at
  FROM skills s JOIN knowledge_items k
    ON k.organization_id = s.organization_id AND k.kind = 'skill' AND k.slug = s.slug
  WHERE s.organization_id = $organization AND (s.owner_user_id IS NULL OR s.owner_user_id = $viewer)
    AND (s.enabled = 1 OR $session)
)`;

export const EXPIRED = `v.valid_until <= ${SQL_NOW}`;

export const ITEM_SELECT = `v.id, v.kind, v.slug, v.name, v.revision, v.audience,
  CASE WHEN ${EXPIRED} THEN 'expired' ELSE v.status END AS status, v.pinned, v.enabled,
  v.owner_user_id AS ownerUserId, v.folder_id AS folderId, v.confirmed_at AS confirmedAt,
  v.confirmed_by AS confirmedBy, v.valid_until AS validUntil, v.rationale,
  (SELECT n.slug FROM visible_items n WHERE n.id = v.successor) AS successorSlug,
  (SELECT b.slug FROM visible_items b WHERE b.id = v.exception_for) AS exceptionSlug`;

export const memberField = (field: "id" | "name" | "image", organization: string, user: string) =>
  `(SELECT person.${field} FROM member seat JOIN "user" person ON person.id = seat.userId
    WHERE seat.organizationId = ${organization} AND seat.userId = ${user})`;

export const BY_AGENT = "COALESCE(e.agent_id IS NOT NULL OR e.origin = 'agent', 0)";

export const filedIn = (alias: string, folder: string) =>
  folder === MEMORY_FOLDER_NONE
    ? `${alias}.folder_id IS NULL`
    : `${alias}.folder_id IN (SELECT $folder
        UNION ALL SELECT id FROM memory_folders WHERE organization_id = $organization AND parent_id = $folder)`;

export const activeMemory = (alias: string, { project = "NULL", everywhere = false } = {}) => {
  const parentOf = (folder: string) =>
    `(SELECT parent_id FROM memory_folders WHERE organization_id = state.organization_id AND id = ${folder})`;
  return `(${alias}.pinned = 1 OR NOT EXISTS (
    SELECT 1 FROM knowledge_items state
    WHERE state.organization_id = ${alias}.organization_id AND state.kind = 'memory' AND state.slug = ${alias}.slug AND (
      state.status <> 'current' OR state.valid_until <= ${SQL_NOW}
      OR (state.exception_for IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM knowledge_items base
        JOIN memories origin ON origin.organization_id = base.organization_id AND origin.slug = base.slug
        WHERE base.organization_id = state.organization_id AND base.id = state.exception_for
          AND base.kind = 'memory' AND base.status = 'current' AND origin.pinned = 0
          AND origin.owner_user_id IS ${alias}.owner_user_id
          AND (origin.folder_id IS ${alias}.folder_id OR ((${everywhere ? 1 : 0} OR ${alias}.folder_id = ${project})
            AND (origin.folder_id IS NULL OR origin.folder_id = ${parentOf(`${alias}.folder_id`)})))))
      OR EXISTS (
        SELECT 1 FROM knowledge_items exception
        JOIN memories narrow ON narrow.organization_id = exception.organization_id AND narrow.slug = exception.slug
        WHERE exception.organization_id = state.organization_id AND exception.exception_for = state.id
          AND exception.kind = 'memory' AND exception.status = 'current' AND exception.valid_until > ${SQL_NOW}
          AND narrow.owner_user_id IS ${alias}.owner_user_id
          AND (narrow.folder_id IS ${alias}.folder_id OR (narrow.folder_id = ${project}
            AND (${alias}.folder_id IS NULL OR ${alias}.folder_id = ${parentOf(project)}))))
    )))`;
};
