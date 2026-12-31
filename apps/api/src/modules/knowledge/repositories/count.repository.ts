import type { KnowledgeKind } from "@runelay/shared";
import { db } from "@/db/connection";
import { accessBindings, type Bindings } from "@/modules/knowledge/repositories/item.repository";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import { VISIBLE_ITEMS } from "@/modules/knowledge/utils/access-sql";

export const countItems = (caller: KnowledgeCaller, kind: KnowledgeKind, limit = -1) =>
  db
    .query<{ total: number }, Bindings>(
      `WITH ${VISIBLE_ITEMS}
       SELECT COUNT(*) AS total FROM (SELECT 1 FROM visible_items WHERE kind = $kind LIMIT $limit)`,
    )
    .get({ ...accessBindings(caller), kind, limit })?.total ?? 0;
