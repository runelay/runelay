import {
  fail,
  type KnowledgeItem,
  type ListResponsibilitiesInput,
  ok,
  type Page,
  type Result,
  type SkillResponsibility,
  type SkillResponsibilityInput,
} from "@runelay/shared";
import { db } from "@/db/connection";
import { transact } from "@/db/transact";
import {
  accessBindings,
  type Bindings,
  findItem,
  itemView,
  originOf,
  pageRows,
  storedItem,
} from "@/modules/knowledge/repositories/item.repository";
import { rightsOf } from "@/modules/knowledge/services/access.service";
import type { ItemRow, KnowledgeCaller, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { ITEM_SELECT, VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";
import { missing, reading } from "@/modules/knowledge/utils/result";
import { memberCan } from "@/modules/organizations/utils/member-can";
import { SQL_NOW } from "@/shared/constants/sql.constants";

const ROSTER = `WITH ${VISIBLE_ITEMS}, roster AS (
  SELECT v.id, declared.user_id FROM visible_items v
  JOIN knowledge_responsibilities declared ON declared.organization_id = v.organization_id
    AND declared.item_id = v.id AND declared.audience = v.audience
  WHERE v.kind = 'skill' AND v.owner_user_id IS NULL AND v.enabled = 1
    AND ${memberCan("declared.organization_id", "declared.user_id", "skills.write")})`;

const SINGLE_OWNER = `${ROSTER}
  SELECT ${ITEM_SELECT} FROM visible_items v
  WHERE v.id IN (SELECT id FROM roster GROUP BY id HAVING COUNT(*) = 1)`;

export const responsibilityOf = (caller: KnowledgeCaller, skill: StoredItem): Result<SkillResponsibility | null> => {
  if (skill.kind !== "skill" || skill.ownerUserId || !skill.enabled || originOf(caller) !== "human") return ok(null);
  const rights = rightsOf(caller);
  if (rights.error) return rights;
  const row = db
    .query<{ people: number; mine: number }, Bindings>(
      `${ROSTER} SELECT COUNT(*) AS people, COUNT(*) FILTER (WHERE user_id = $viewer) AS mine
       FROM roster WHERE id = $item`,
    )
    .get({ ...accessBindings(caller), item: skill.id });
  return ok({
    people: row?.people ?? 0,
    declaredByMe: (row?.mine ?? 0) > 0,
    canDeclare: rights.data.has("skills.write"),
  });
};

export const countSingleOwner = (caller: KnowledgeCaller): number | null =>
  originOf(caller) === "human" && rightsOf(caller).data?.has("members.manage")
    ? (db
        .query<{ total: number }, Bindings>(`SELECT COUNT(*) AS total FROM (${SINGLE_OWNER})`)
        .get(accessBindings(caller))?.total ?? 0)
    : null;

export const listSingleOwner = (
  caller: KnowledgeCaller,
  { q = "", ...page }: ListResponsibilitiesInput,
): Result<Page<KnowledgeItem>> =>
  reading(() => {
    const { items, ...rest } = pageRows<ItemRow>(
      `${SINGLE_OWNER} AND instr(lower(v.name || ' ' || v.slug), lower($q)) > 0`,
      { ...accessBindings(caller), q },
      "v.updated_at DESC, v.id",
      page,
    );
    return ok({ ...rest, items: items.map((row) => itemView(storedItem(row))) });
  });

export const changeResponsibility = (
  caller: KnowledgeCaller,
  slug: string,
  { action, itemId, expectedRevision }: SkillResponsibilityInput,
): Result<SkillResponsibility> =>
  transact(() => {
    const found = findItem(caller, "skill", slug);
    if (found.error) return found;
    const skill = found.data;
    if (!skill.enabled || skill.ownerUserId) return missing();
    if (skill.id !== itemId || skill.revision !== expectedRevision) return fail("VERSION_CONFLICT");
    if (action === "take") {
      db.query(
        `INSERT OR REPLACE INTO knowledge_responsibilities (organization_id, item_id, audience, user_id, declared_at)
         VALUES (?, ?, ?, ?, ${SQL_NOW})`,
      ).run(caller.organizationId, skill.id, skill.audience, caller.viewerId);
    } else {
      db.query("DELETE FROM knowledge_responsibilities WHERE organization_id = ? AND item_id = ? AND user_id = ?").run(
        caller.organizationId,
        skill.id,
        caller.viewerId,
      );
    }
    const changed = responsibilityOf(caller, skill);
    if (changed.error) return changed;
    return changed.data ? ok(changed.data) : missing();
  });
