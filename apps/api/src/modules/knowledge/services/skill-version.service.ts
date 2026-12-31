import {
  fail,
  type KnowledgeDetail,
  type KnowledgeItem,
  type KnowledgeKind,
  ok,
  type Page,
  type RestoreSkillInput,
  type Result,
  type SkillRevision,
  type SkillSnapshot,
} from "@runelay/shared";
import { transact } from "@/db/transact";
import { openToolNames } from "@/modules/connectors/services/connection.service";
import { toIdentifier } from "@/modules/gateway/utils/schema-to-typescript";
import { SKILL_SNAPSHOT_MAX_BYTES } from "@/modules/knowledge/constants/knowledge.constants";
import { findEditor, findItem, itemView } from "@/modules/knowledge/repositories/item.repository";
import {
  findRequirements,
  findVersion,
  findVersionFiles,
  pageVersions,
} from "@/modules/knowledge/repositories/skill-version.repository";
import { responsibilityOf } from "@/modules/knowledge/services/responsibility.service";
import type { KnowledgeCaller, StoredItem } from "@/modules/knowledge/types/knowledge.types";
import { missing, reading } from "@/modules/knowledge/utils/result";
import { updateSkill } from "@/modules/skills/services/skill.service";
import { pageOf } from "@/shared/utils/page";

export const describeItem = (caller: KnowledgeCaller, kind: KnowledgeKind, slug: string): Result<KnowledgeDetail> =>
  reading(() => {
    const found = findItem(caller, kind, slug);
    if (found.error) return found;
    const { organizationId } = caller;
    const toolsOf = (name: string) =>
      openToolNames({ organizationId, name })?.flatMap((tool) => [tool, toIdentifier(tool)]) ?? null;
    const responsibility = responsibilityOf(caller, found.data);
    if (responsibility.error) return responsibility;
    return ok({
      item: itemView(found.data),
      requirements: kind === "skill" ? findRequirements(caller, found.data, toolsOf) : [],
      responsibility: responsibility.data,
      ...findEditor(caller, found.data),
    });
  });

export const listSkillVersions = (
  caller: KnowledgeCaller,
  slug: string,
  { cursor, limit }: { cursor: number; limit: number },
): Result<Page<SkillRevision>> =>
  reading(() => {
    const skill = findItem(caller, "skill", slug);
    if (skill.error) return skill;
    const { rows, total } = pageVersions(caller, skill.data, limit, cursor);
    return ok(
      pageOf(
        rows.map((row) => ({ ...row, editedByAgent: row.editedByAgent === 1 })),
        total,
        cursor,
      ),
    );
  });

const snapshotOf = (organizationId: string, skill: StoredItem, revision: number): Result<SkillSnapshot> => {
  const version = findVersion(organizationId, skill, revision);
  if (!version) return missing();
  const { size, ...snapshot } = version;
  if (size > SKILL_SNAPSHOT_MAX_BYTES) return fail("QUOTA_EXCEEDED");
  return ok({ ...snapshot, files: findVersionFiles(organizationId, skill, revision) });
};

export const readSkillVersion = (caller: KnowledgeCaller, slug: string, revision: number): Result<SkillSnapshot> =>
  reading(() => {
    const skill = findItem(caller, "skill", slug);
    return skill.error ? skill : snapshotOf(caller.organizationId, skill.data, revision);
  });

export const restoreSkill = (
  caller: KnowledgeCaller,
  slug: string,
  { revision, expectedRevision }: RestoreSkillInput,
): Result<KnowledgeItem> =>
  transact(() => {
    const skill = findItem(caller, "skill", slug);
    if (skill.error) return skill;
    if (skill.data.revision !== expectedRevision) return fail("VERSION_CONFLICT");
    const snapshot = snapshotOf(caller.organizationId, skill.data, revision);
    if (snapshot.error) return snapshot;
    const { revision: _, ...content } = snapshot.data;
    const restored = updateSkill(caller.organizationId, slug, content, caller.viewerId);
    if (restored.error) return restored;
    const current = findItem(caller, "skill", slug);
    return current.error ? current : ok(itemView(current.data));
  });
