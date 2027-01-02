import { z } from "zod";
import { MEMORY_BULK_LIMIT, memoryFolderIdSchema, memoryFolderRefSchema } from "../memories/memory-folder.schema";
import { pushedAtSchema } from "../memories/memory.schema";
import { receivedFromSchema } from "../origin/received-from.schema";
import { paginationSchema } from "../pagination/pagination.schema";
import { visibilitySchema } from "../visibility/visibility.schema";

export const skillSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:[-:][a-z0-9]+)*$/, "Use letras minúsculas, números, hífen ou dois-pontos");

const SKILL_ENTRY_FILE = "SKILL.MD";

const foldPath = (path: string) => path.normalize("NFKC").replace(/\p{Cf}/gu, "");

const foldSegment = (segment: string) => segment.replace(/[. ]+$/, "");

export const isSkillEntryPath = (path: string) => {
  const [first = "", ...rest] = foldPath(path)
    .split("/")
    .filter((segment) => foldSegment(segment) !== "");
  const [name = ""] = first.split(":");
  return rest.length === 0 && foldSegment(name).toUpperCase() === SKILL_ENTRY_FILE;
};

export const isSkillFilePath = (path: string) => {
  const segments = foldPath(path).split("/");
  if (path.includes("\\") || segments.some((segment) => foldSegment(segment) === "")) return false;
  return foldSegment(segments[0]?.split(":")[0] ?? "").toUpperCase() !== SKILL_ENTRY_FILE;
};

export const skillFileSchema = z.object({
  path: z.string().trim().min(1).max(300).refine(isSkillFilePath, "Caminho inválido"),
  content: z.string().max(500_000),
});

const isEntryCopy = (file: unknown) =>
  typeof file === "object" &&
  file !== null &&
  "path" in file &&
  typeof file.path === "string" &&
  isSkillEntryPath(file.path);

export const SKILL_DOCUMENT_LIMIT = 200_000;
export const GITHUB_INSTALL_BATCH = 20;
export const GITHUB_INSTALL_LIMIT = 50;
export const skillDocumentFilenameSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(/\.(md|markdown|txt)$/i);

const skillFolderIdSchema = memoryFolderIdSchema.nullable();

export const uploadSkillSchema = z.object({
  filename: skillDocumentFilenameSchema,
  content: z.string().trim().min(1).max(SKILL_DOCUMENT_LIMIT),
  folderId: skillFolderIdSchema.optional(),
});

const skillFields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000),
  body: z.string().max(SKILL_DOCUMENT_LIMIT),
  enabled: z.boolean(),
  files: z.array(skillFileSchema).max(200),
};

export const createSkillSchema = z.object({
  ...skillFields,
  slug: skillSlugSchema,
  description: skillFields.description.default(""),
  enabled: skillFields.enabled.default(true),
  files: skillFields.files.default([]),
  visibility: visibilitySchema.optional(),
  folderId: skillFolderIdSchema.optional(),
  receivedFrom: receivedFromSchema.optional(),
});

const sameFileKey = (path: string) => foldPath(path).toLowerCase();

export const skillPayloadSchema = z.object({
  name: skillFields.name,
  description: skillFields.description,
  body: skillFields.body,
  files: skillFields.files.refine(
    (files) => new Set(files.map(({ path }) => sameFileKey(path))).size === files.length,
    "Dois arquivos têm o mesmo caminho",
  ),
});

export const updateSkillSchema = z
  .object({ ...skillFields, visibility: visibilitySchema, folderId: skillFolderIdSchema })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");

export const listSkillsSchema = paginationSchema.extend({
  query: z.string().trim().max(200).optional(),
  enabled: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  visibility: visibilitySchema.optional(),
  folder: memoryFolderIdSchema.optional(),
  folderRef: memoryFolderRefSchema.optional(),
});

export const bulkSkillFolderSchema = z.object({
  slugs: z.array(skillSlugSchema).min(1).max(MEMORY_BULK_LIMIT),
  folderId: skillFolderIdSchema,
});

export const SKILL_EXPORT_LIMIT = 50;

export const exportSkillsSchema = z.object({
  slugs: z.array(skillSlugSchema).min(1).max(SKILL_EXPORT_LIMIT),
});

export const importedSkillSchema = createSkillSchema.extend({
  files: z
    .preprocess(
      (files) => (Array.isArray(files) ? files.filter((file) => !isEntryCopy(file)) : files),
      skillFields.files,
    )
    .default([]),
  updatedAt: pushedAtSchema.optional(),
});

export const importSkillsSchema = z.object({
  skills: z.array(importedSkillSchema).max(500),
});

export const skillWriteSchema = z.object({
  slug: skillSlugSchema,
  body: skillFields.body,
  name: skillFields.name.optional(),
  description: skillFields.description.optional(),
  visibility: visibilitySchema.optional(),
  folderId: skillFolderIdSchema.optional(),
  folder: memoryFolderRefSchema.optional(),
});

export const githubSkillSourceSchema = z.object({ source: z.string().trim().min(1).max(500) });

const githubSkillSelectorSchema = z.string().trim().min(1).max(300);

export const installGithubSkillSchema = githubSkillSourceSchema.extend({
  skill: githubSkillSelectorSchema.optional(),
  folderId: skillFolderIdSchema.optional(),
});

export const installGithubSkillsSchema = githubSkillSourceSchema.extend({
  skills: z.array(githubSkillSelectorSchema).min(1).max(GITHUB_INSTALL_LIMIT),
  visibility: visibilitySchema.optional(),
  folderId: skillFolderIdSchema.optional(),
});
