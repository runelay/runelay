import { fail, type KnowledgeKind, ok, type Result, type Visibility } from "@runelay/shared";
import { db } from "@/db/connection";
import { REVIEW_REQUIRED_MESSAGE } from "@/modules/knowledge/constants/knowledge.constants";
import { reviewRequired } from "@/modules/knowledge/repositories/settings.repository";
import { reading } from "@/modules/knowledge/utils/result";
import { memoryVisibleTo } from "@/modules/memory-folders/utils/folder-access";

export class Reviewed {
  readonly #approved = true;
  get approved() {
    return this.#approved;
  }
}

const VISIBLE: Record<KnowledgeKind, string> = {
  memory: `memories item WHERE item.organization_id = $organization AND ${memoryVisibleTo("item", "$viewer")}`,
  skill: `skills item WHERE item.organization_id = $organization
    AND (item.owner_user_id IS NULL OR item.owner_user_id = $viewer)`,
};

const refused = () => fail("APPROVAL_REQUIRED", REVIEW_REQUIRED_MESSAGE);

export const guardCreate = (organizationId: string, owner: string | null, reviewed?: Reviewed): Result<null> =>
  reading(() => (reviewed?.approved || owner !== null || !reviewRequired(organizationId) ? ok(null) : refused()));

export const guardEdit = (
  organizationId: string,
  viewerId: string | null,
  kind: KnowledgeKind,
  slug: string,
  visibility?: Visibility,
  reviewed?: Reviewed,
): Result<null> =>
  reading(() => {
    if (reviewed?.approved || (visibility === "private" && viewerId) || !reviewRequired(organizationId))
      return ok(null);
    const item = db
      .query<{ shared: 0 | 1 }, { organization: string; viewer: string | null; slug: string }>(
        `SELECT item.owner_user_id IS NULL AS shared FROM ${VISIBLE[kind]} AND item.slug = $slug`,
      )
      .get({ organization: organizationId, viewer: viewerId, slug });
    return item && (item.shared || visibility === "shared") ? refused() : ok(null);
  });

export const guardBatch = (
  organizationId: string,
  viewerId: string | null,
  kind: KnowledgeKind,
  items: { slug: string; visibility?: Visibility }[],
): Result<null> =>
  reading(() => {
    if (!reviewRequired(organizationId)) return ok(null);
    const shared = db
      .query(
        `WITH present AS (SELECT item.slug, item.owner_user_id FROM ${VISIBLE[kind]})
         SELECT 1 FROM json_each($items) incoming LEFT JOIN present ON present.slug = incoming.value ->> 'slug'
         WHERE (present.slug IS NOT NULL AND present.owner_user_id IS NULL)
           OR (present.slug IS NULL AND incoming.value ->> 'visibility' IS NOT 'private') LIMIT 1`,
      )
      .get({
        organization: organizationId,
        viewer: viewerId,
        items: JSON.stringify(items.map(({ slug, visibility }) => ({ slug, visibility }))),
      });
    return shared ? refused() : ok(null);
  });
