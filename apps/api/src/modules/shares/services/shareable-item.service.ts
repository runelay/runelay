import { fail, ok, type Result, type ShareKind, type TeamPermission } from "@runelay/shared";
import { MEMORY_PINNED_ROLE_MESSAGE } from "@/modules/memories/constants/memory.constants";
import { findMemory } from "@/modules/memories/services/memory.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { SECRET_EDIT_FORBIDDEN_MESSAGE } from "@/modules/secrets/constants/secret.constants";
import { getSecret } from "@/modules/secrets/services/secret.service";
import type { ShareableItem } from "@/modules/shares/types/share.types";
import { findSkill } from "@/modules/skills/services/skill.service";

type Finder = (organizationId: string, viewerId: string, ref: string) => Result<ShareableItem>;

const allowed = (
  organizationId: string,
  viewerId: string,
  permission: TeamPermission,
  message?: string,
): Result<null> => {
  const access = ensurePermission(organizationId, viewerId, permission, message);
  return access.error ? access : ok(null);
};

const FINDERS: Record<ShareKind, Finder> = {
  secret: (organizationId, viewerId, ref) => {
    const secret = getSecret(organizationId, viewerId, ref);
    if (secret.error) return secret;
    const { id, name, level } = secret.data;
    return ok({ id, name, editable: level === "edit" ? ok(null) : fail("FORBIDDEN", SECRET_EDIT_FORBIDDEN_MESSAGE) });
  },
  memory: (organizationId, viewerId, ref) => {
    const memory = findMemory(organizationId, ref, viewerId);
    if (memory.error) return memory;
    const { slug, pinned } = memory.data;
    const writes = allowed(organizationId, viewerId, "memories.write");
    const editable =
      writes.error || !pinned ? writes : allowed(organizationId, viewerId, "memories.pin", MEMORY_PINNED_ROLE_MESSAGE);
    return ok({ id: slug, name: slug, editable });
  },
  skill: (organizationId, viewerId, ref) => {
    const skill = findSkill(organizationId, ref, viewerId);
    if (skill.error) return skill;
    const { slug } = skill.data;
    return ok({ id: slug, name: slug, editable: allowed(organizationId, viewerId, "skills.write") });
  },
};

export const findShareable = (organizationId: string, viewerId: string, kind: ShareKind, ref: string) =>
  FINDERS[kind](organizationId, viewerId, ref);

export const allowSaving = (organizationId: string, viewerId: string, kind: ShareKind): Result<null> =>
  kind === "secret"
    ? ok(null)
    : allowed(organizationId, viewerId, kind === "memory" ? "memories.write" : "skills.write");
