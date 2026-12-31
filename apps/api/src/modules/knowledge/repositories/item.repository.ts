import { fail, type KnowledgeItem, type KnowledgeKind, ok, type Page, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import type { EditorRow, ItemRow, KnowledgeCaller, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { BY_AGENT, ITEM_SELECT, memberField, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { missing } from "@/modules/knowledge/utils/result";
import { SQL_NOW } from "@/shared/constants/sql.constants";
import { pageOf } from "@/shared/utils/page";

export type Bindings = Record<string, string | number | null>;

export const originOf = ({ authMethod }: Pick<KnowledgeCaller, "authMethod">) =>
  authMethod === "session" ? "human" : "agent";

export const actorOf = ({ viewerId }: KnowledgeCaller): Result<string> => (viewerId ? ok(viewerId) : fail("FORBIDDEN"));

export const accessBindings = ({ organizationId, viewerId, authMethod }: KnowledgeCaller) => ({
  organization: organizationId,
  viewer: viewerId,
  session: authMethod === "session" ? 1 : 0,
});

export const storedItem = ({ pinned, enabled, ...row }: ItemRow): StoredItem => ({
  ...row,
  pinned: pinned === 1,
  enabled: enabled === 1,
});

export const itemView = ({ audience: _, ownerUserId: __, ...item }: StoredItem): KnowledgeItem => item;

export const findItem = (caller: KnowledgeCaller, kind: KnowledgeKind, slug: string): Result<StoredItem> => {
  const row = db
    .query<ItemRow, Bindings>(
      `WITH ${VISIBLE_ITEMS} SELECT ${ITEM_SELECT} FROM visible_items v WHERE v.kind = $kind AND v.slug = $slug`,
    )
    .get({ ...accessBindings(caller), kind, slug });
  return row ? ok(storedItem(row)) : missing();
};

export const findItems = (caller: KnowledgeCaller, ids: string[]): Map<string, StoredItem> => {
  if (ids.length === 0) return new Map();
  return new Map(
    db
      .query<ItemRow, Bindings>(
        `WITH ${VISIBLE_ITEMS} SELECT ${ITEM_SELECT} FROM visible_items v
         WHERE v.id IN (SELECT value FROM json_each($ids))`,
      )
      .all({ ...accessBindings(caller), ids: JSON.stringify(ids) })
      .map((row) => [row.id, storedItem(row)]),
  );
};

export const sameAudience = (first: StoredItem, second: StoredItem) =>
  first.ownerUserId === second.ownerUserId && first.folderId === second.folderId;

export const pageRows = <T>(
  sql: string,
  bindings: Bindings,
  order: string,
  { cursor, limit }: { cursor: number; limit: number },
): Page<T> => {
  const total =
    db.query<{ total: number }, Bindings>(`SELECT COUNT(*) AS total FROM (${sql})`).get(bindings)?.total ?? 0;
  const rows =
    total > cursor
      ? db
          .query<T, Bindings>(`${sql} ORDER BY ${order} LIMIT $limit OFFSET $cursor`)
          .all({ ...bindings, limit, cursor })
      : [];
  return pageOf(rows, total, cursor);
};

export const findEditor = (caller: KnowledgeCaller, { id, audience }: StoredItem) => {
  const row = db
    .query<EditorRow, [string, string, number]>(
      `SELECT ${memberField("name", "e.organization_id", "e.actor_id")} AS editorName, ${BY_AGENT} AS editedByAgent
       FROM knowledge_events e
       WHERE e.organization_id = ? AND e.item_id = ? AND e.audience = ? AND e.event IN ('created', 'edited')
       ORDER BY e.at DESC, e.id DESC LIMIT 1`,
    )
    .get(caller.organizationId, id, audience);
  return { editorName: row?.editorName ?? null, editedByAgent: row?.editedByAgent === 1 };
};

export const hasActiveException = (organizationId: string, id: string) =>
  db
    .query(
      `SELECT 1 FROM knowledge_items
       WHERE organization_id = ? AND exception_for = ? AND status = 'current' AND valid_until > ${SQL_NOW}`,
    )
    .get(organizationId, id) !== null;
