import {
  type BulkSkillFolderInput,
  type BulkUpdateView,
  type CreateSkillInput,
  createSkillSchema,
  fail,
  type ImportSkillsInput,
  type ListSkillsInput,
  ok,
  type Result,
  type SkillFileInput,
  type SkillPageView,
  type SkillView,
  type SkillWriteInput,
  type UpdateSkillInput,
  type Visibility,
} from "@runelay/shared";
import { splitFrontmatter } from "@runelay/shared/frontmatter";
import type { ItemAuthor } from "@/modules/agent-settings/types/agent-settings.types";
import type { AuthMethod } from "@/modules/auth/types/auth.types";
import { authored } from "@/modules/knowledge/repositories/event.repository";
import {
  guardBatch,
  guardCreate,
  guardEdit,
  type Reviewed,
} from "@/modules/knowledge/services/publication-guard.service";
import { FOLDER_AMBIGUOUS_MESSAGE } from "@/modules/memories/constants/memory.constants";
import { describeAccessChange, findMissingImportFolder } from "@/modules/memories/repositories/memory.repository";
import { ensureMemoryFolder, resolveMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import {
  SKILL_MOVE_HIDES_MESSAGE,
  SKILL_MOVE_OPENS_MESSAGE,
  SKILL_SHARE_FOLDER_MESSAGE,
} from "@/modules/skills/constants/skill.constants";
import {
  findSkill,
  insertSkill,
  isSkillDisabled,
  listSkills,
  moveSkillsToFolder,
  skillExists,
  skillFileQuota,
  skillInHiddenFolder,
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
} from "@/modules/skills/repositories/skill.repository";

export const allowSkill = ({ organizationId, viewerId, authMethod }: ItemAuthor, slug: string): Result<null> => {
  if (authMethod === "session") return ok(null);
  const disabled = isSkillDisabled(organizationId, slug, viewerId);
  if (disabled.error) return disabled;
  return disabled.data ? fail("SKILL_DISABLED") : ok(null);
};

export const listSkillPage = (
  organizationId: string,
  { folderRef, ...input }: ListSkillsInput,
  viewerId: string | null = null,
  onlyEnabled = false,
): Result<SkillPageView> => {
  if (folderRef === undefined) return listSkills(organizationId, input, viewerId, onlyEnabled);
  if (input.folder !== undefined) return fail("INVALID_INPUT", FOLDER_AMBIGUOUS_MESSAGE);
  const scope = resolveMemoryFolder(organizationId, folderRef, viewerId);
  if (scope.error) return scope;
  const page = listSkills(organizationId, { ...input, folder: scope.data.id }, viewerId, onlyEnabled);
  return page.error ? page : ok({ ...page.data, scopeFolderId: scope.data.id });
};

const allowMove = (
  organizationId: string,
  slugs: string[],
  folderId: string | null,
  viewerId: string | null,
  authMethod: AuthMethod,
): Result<null> => {
  const change = describeAccessChange(organizationId, slugs, folderId, viewerId, "skills");
  if (change.error) return change;
  if (change.data.hides) {
    const allowed = ensurePermission(organizationId, viewerId, "skills.delete", SKILL_MOVE_HIDES_MESSAGE);
    if (allowed.error) return allowed;
  }
  if (!change.data.opens) return ok(null);
  if (authMethod !== "session") return fail("FORBIDDEN", SKILL_MOVE_OPENS_MESSAGE);
  const allowed = ensurePermission(organizationId, viewerId, "roles.manage", SKILL_MOVE_OPENS_MESSAGE);
  return allowed.error ? allowed : ok(null);
};

export const createSkill = (
  organizationId: string,
  input: CreateSkillInput,
  viewerId: string | null = null,
  reviewed?: Reviewed,
): Result<SkillView> => {
  const enabled = input.enabled && !input.receivedFrom;
  const folder = ensureMemoryFolder(organizationId, input.folderId, viewerId);
  if (folder.error) return folder;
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
    folderId,
  }: {
    filename: string;
    content: string;
    slug?: string;
    files?: SkillFileInput[];
    visibility?: Visibility;
    folderId?: string | null;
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
    folderId,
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
  authMethod: AuthMethod = "api_key",
): Result<SkillView> => {
  const allowed = allowPrivatize(organizationId, viewerId, "skills.delete", input.visibility, () =>
    findSkill(organizationId, slug, viewerId),
  );
  if (allowed.error) return allowed;
  const folder = ensureMemoryFolder(organizationId, input.folderId, viewerId);
  if (folder.error) return folder;
  if (input.folderId !== undefined && input.visibility !== "private") {
    const moved = allowMove(organizationId, [slug], input.folderId, viewerId, authMethod);
    if (moved.error) return moved;
  }
  if (input.visibility === "shared" && input.folderId === undefined) {
    const hidden = skillInHiddenFolder(organizationId, slug, viewerId);
    if (hidden.error) return hidden;
    if (hidden.data) return fail("MEMORY_FOLDER_NOT_FOUND", SKILL_SHARE_FOLDER_MESSAGE);
  }
  const publishable = guardEdit(organizationId, viewerId, "skill", slug, input.visibility, reviewed);
  if (publishable.error) return publishable;
  const updated = authored(organizationId, () => updateSkillRow(organizationId, slug, input, viewerId));
  return updated.error ? updated : findSkill(organizationId, slug, viewerId);
};

export const moveSkills = (
  organizationId: string,
  input: BulkSkillFolderInput,
  viewerId: string | null = null,
  authMethod: AuthMethod = "api_key",
): Result<BulkUpdateView> => {
  const folder = ensureMemoryFolder(organizationId, input.folderId, viewerId);
  if (folder.error) return folder;
  const allowed = allowMove(organizationId, input.slugs, input.folderId, viewerId, authMethod);
  if (allowed.error) return allowed;
  const publishable = guardBatch(
    organizationId,
    viewerId,
    "skill",
    input.slugs.map((slug) => ({ slug, visibility: "private" })),
  );
  if (publishable.error) return publishable;
  const moved = authored(organizationId, () =>
    moveSkillsToFolder(organizationId, input, viewerId, authMethod !== "session"),
  );
  return moved.error ? moved : ok({ updated: moved.data });
};

const folderIdOf = (
  organizationId: string,
  { folder, folderId }: Pick<SkillWriteInput, "folder" | "folderId">,
  viewerId: string | null,
): Result<string | null | undefined> => {
  if (folder === undefined) return ok(folderId);
  if (folderId !== undefined) return fail("INVALID_INPUT", FOLDER_AMBIGUOUS_MESSAGE);
  const resolved = resolveMemoryFolder(organizationId, folder, viewerId);
  return resolved.error ? resolved : ok(resolved.data.id);
};

export const writeSkill = (
  organizationId: string,
  { slug, folder, folderId: requestedFolderId, ...written }: SkillWriteInput,
  viewerId: string | null = null,
): Result<SkillView> => {
  const allowed = allowSkill({ organizationId, viewerId, authMethod: "api_key" }, slug);
  if (allowed.error) return allowed;
  const target = folderIdOf(organizationId, { folder, folderId: requestedFolderId }, viewerId);
  if (target.error) return target;
  const fields = { ...written, folderId: target.data };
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
      folderId: fields.folderId,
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
  const missingFolder = findMissingImportFolder(organizationId, skills, viewerId, "skills");
  if (missingFolder.error) return missingFolder;
  const folder = ensureMemoryFolder(organizationId, missingFolder.data, viewerId);
  if (folder.error) return folder;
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
