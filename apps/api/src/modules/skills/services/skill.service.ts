import {
  type CreateSkillInput,
  createSkillSchema,
  fail,
  type ImportSkillsInput,
  ok,
  type Result,
  type SkillFileInput,
  type SkillView,
  type SkillWriteInput,
  type UpdateSkillInput,
  type Visibility,
} from "@runelay/shared";
import { splitFrontmatter } from "@runelay/shared/frontmatter";
import type { ItemAuthor } from "@/modules/agent-settings/types/agent-settings.types";
import { authored } from "@/modules/knowledge/repositories/event.repository";
import {
  guardBatch,
  guardCreate,
  guardEdit,
  type Reviewed,
} from "@/modules/knowledge/services/publication-guard.service";
import {
  findSkill,
  insertSkill,
  isSkillDisabled,
  skillExists,
  skillFileQuota,
  updateSkillRow,
  upsertSkillFile,
  upsertSkills,
} from "@/modules/skills/repositories/skill.repository";
import { importSizeQuota } from "@/shared/quota";
import { allowPrivateImport, allowPrivatize, ownerFor } from "@/shared/utils/visibility";

export {
  deleteSkillRow as deleteSkill,
  exportSkills,
  findSkill,
  findSkillFile,
  listSkills,
} from "@/modules/skills/repositories/skill.repository";

export const allowSkill = ({ organizationId, viewerId, authMethod }: ItemAuthor, slug: string): Result<null> => {
  if (authMethod === "session") return ok(null);
  const disabled = isSkillDisabled(organizationId, slug, viewerId);
  if (disabled.error) return disabled;
  return disabled.data ? fail("SKILL_DISABLED") : ok(null);
};

export const createSkill = (
  organizationId: string,
  input: CreateSkillInput,
  viewerId: string | null = null,
  reviewed?: Reviewed,
): Result<SkillView> => {
  const enabled = input.enabled && !input.receivedFrom;
  const owner = ownerFor(input.visibility, viewerId) ?? null;
  const publishable = guardCreate(organizationId, owner, reviewed);
  if (publishable.error) return publishable;
  const created = authored(organizationId, () => insertSkill(organizationId, { ...input, enabled }, owner));
  return created.error ? created : findSkill(organizationId, input.slug, viewerId);
};

export const installSkillDocument = (
  organizationId: string,
  {
    filename,
    content,
    slug: requestedSlug,
    files,
    visibility,
  }: {
    filename: string;
    content: string;
    slug?: string;
    files?: SkillFileInput[];
    visibility?: Visibility;
  },
  viewerId: string | null = null,
): Result<SkillView> => {
  const { meta, body } = splitFrontmatter(content);
  const name = typeof meta.name === "string" && meta.name.trim() ? meta.name.trim() : filename;
  const slug = (requestedSlug ?? name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const parsed = createSkillSchema.safeParse({
    slug,
    name,
    description: typeof meta.description === "string" ? meta.description : "",
    body: body.trim(),
    files,
    visibility,
  });
  if (!parsed.success) return fail("INVALID_INPUT", "The document does not produce a valid Runelay skill.");
  return createSkill(organizationId, parsed.data, viewerId);
};

export const updateSkill = (
  organizationId: string,
  slug: string,
  input: UpdateSkillInput,
  viewerId: string | null = null,
  reviewed?: Reviewed,
): Result<SkillView> => {
  const allowed = allowPrivatize(organizationId, viewerId, "skills.delete", input.visibility, () =>
    findSkill(organizationId, slug, viewerId),
  );
  if (allowed.error) return allowed;
  const publishable = guardEdit(organizationId, viewerId, "skill", slug, input.visibility, reviewed);
  if (publishable.error) return publishable;
  const updated = authored(organizationId, () => updateSkillRow(organizationId, slug, input, viewerId));
  return updated.error ? updated : findSkill(organizationId, slug, viewerId);
};

export const writeSkill = (
  organizationId: string,
  { slug, ...fields }: SkillWriteInput,
  viewerId: string | null = null,
): Result<SkillView> => {
  const allowed = allowSkill({ organizationId, viewerId, authMethod: "api_key" }, slug);
  if (allowed.error) return allowed;
  const exists = skillExists(organizationId, slug, viewerId);
  if (exists.error) return exists;
  if (exists.data) return updateSkill(organizationId, slug, fields, viewerId);
  return createSkill(
    organizationId,
    {
      slug,
      name: fields.name ?? slug,
      description: fields.description ?? "",
      body: fields.body,
      enabled: true,
      files: [],
      visibility: fields.visibility,
    },
    viewerId,
  );
};

export const writeSkillFile = (
  organizationId: string,
  slug: string,
  file: SkillFileInput,
  viewerId: string | null = null,
): Result<SkillView> => {
  const allowed = allowSkill({ organizationId, viewerId, authMethod: "api_key" }, slug);
  if (allowed.error) return allowed;
  const publishable = guardEdit(organizationId, viewerId, "skill", slug);
  if (publishable.error) return publishable;
  const written = authored(organizationId, () => upsertSkillFile(organizationId, slug, file, viewerId));
  return written.error ? written : findSkill(organizationId, slug, viewerId);
};

export const importSkills = (
  organizationId: string,
  { skills }: ImportSkillsInput,
  viewerId: string | null = null,
  onlyEnabled = false,
) => {
  const size = importSizeQuota(skills.length);
  if (size.error) return size;
  const allowed = allowPrivateImport(skills, viewerId);
  if (allowed.error) return allowed;
  const adding = skills.reduce((total, { files }) => total + files.length, 0);
  const quota = skillFileQuota(
    organizationId,
    adding,
    skills.map(({ slug }) => slug),
  );
  if (quota.error) return quota;
  const publishable = guardBatch(organizationId, viewerId, "skill", skills);
  if (publishable.error) return publishable;
  return authored(organizationId, () => upsertSkills(organizationId, skills, viewerId, onlyEnabled));
};
