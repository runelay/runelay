import type { ShareKind } from "@runelay/shared";
import { memoryVisibleTo } from "@/modules/memory-folders/utils/folder-access";
import { memberCan } from "@/modules/organizations/utils/member-can";
import { readableBy, secretLevel } from "@/modules/secrets/utils/secret-access";

interface ItemRef {
  kind: string;
  id: string;
  organization: string;
}

const skillVisibleTo = (viewer: string) => `(item.owner_user_id IS NULL OR item.owner_user_id = ${viewer})`;

const itemExists = ({ organization, id }: ItemRef, table: string, key: "id" | "slug", condition: string) =>
  `EXISTS (SELECT 1 FROM ${table} item WHERE item.organization_id = ${organization} AND item.${key} = ${id}
     AND ${condition})`;

const byKind = (kind: string, conditions: Record<ShareKind, string>) =>
  `CASE ${kind} ${Object.entries(conditions)
    .map(([name, condition]) => `WHEN '${name}' THEN ${condition}`)
    .join(" ")} ELSE 0 END`;

export const seesSharedItem = (item: ItemRef, viewer: string) =>
  byKind(item.kind, {
    secret: itemExists(item, "user_secrets", "id", readableBy("item", viewer)),
    memory: itemExists(item, "memories", "slug", memoryVisibleTo("item", viewer)),
    skill: itemExists(item, "skills", "slug", skillVisibleTo(viewer)),
  });

const mayShareItem = (item: ItemRef, viewer: string) =>
  byKind(item.kind, {
    secret: `(${itemExists(item, "user_secrets", "id", `(${secretLevel("item", viewer)}) = 'edit'`)}
       AND EXISTS (SELECT 1 FROM member holder
         WHERE holder.organizationId = ${item.organization} AND holder.userId = ${viewer}))`,
    memory: `(${itemExists(item, "memories", "slug", memoryVisibleTo("item", viewer))}
       AND ${memberCan(item.organization, viewer, "memories.write")})`,
    skill: `(${itemExists(item, "skills", "slug", skillVisibleTo(viewer))}
       AND ${memberCan(item.organization, viewer, "skills.write")})`,
  });

const SHARED_ITEM: ItemRef = {
  kind: "item_shares.kind",
  id: "item_shares.item_id",
  organization: "item_shares.organization_id",
};

export const SHARE_KEPT = `(CASE WHEN opened_at IS NOT NULL AND one_time THEN opened_at > $usedSince
    ELSE expires_at IS NULL OR expires_at > $now END
  AND NOT EXISTS (SELECT 1 FROM organization_share_settings o
    WHERE o.organization_id = item_shares.organization_id AND o.share_links = 0)
  AND ${mayShareItem(SHARED_ITEM, "item_shares.creator_id")})`;

export const SHARE_OUTDATED = `CASE kind
    WHEN 'memory' THEN EXISTS (SELECT 1 FROM memories item WHERE item.organization_id = item_shares.organization_id
      AND item.slug = item_id AND item.updated_at > item_shares.created_at)
    WHEN 'skill' THEN EXISTS (SELECT 1 FROM skills item WHERE item.organization_id = item_shares.organization_id
      AND item.slug = item_id AND item.updated_at > item_shares.created_at)
    ELSE outdated END`;
