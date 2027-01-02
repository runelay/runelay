import { z } from "zod";
import { agentKey, agentPath } from "./memory-agent";

export const memoryFolderColorSchema = z.enum([
  "yellow",
  "blue",
  "green",
  "pink",
  "purple",
  "orange",
  "teal",
  "red",
  "gray",
]);

export const MEMORY_FOLDER_COLORS = memoryFolderColorSchema.options;

export const MEMORY_FOLDER_NONE = "none";

export const memoryFolderIdSchema = z.string().trim().min(1).max(64);

export const memoryFolderNameSchema = z.string().trim().min(1).max(60);

export const memoryFolderRefSchema = z.string().trim().min(1).max(123);

export const listMemoryFoldersSchema = z.object({ query: z.string().trim().max(60).optional() });

const FOLDER_IMAGE_MAX_CHARS = 700_000;

const folderImageSchema = z
  .string()
  .trim()
  .max(FOLDER_IMAGE_MAX_CHARS)
  .regex(
    /^(?:https:\/\/\S{1,2040}|data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2})$/,
    "Use uma imagem PNG, JPG ou WebP de até 512 KB: um link https ou uma data URL em base64.",
  );

const folderPositionSchema = z.number().int().min(0).max(100_000);

export const createMemoryFolderSchema = z.object({
  name: memoryFolderNameSchema,
  color: memoryFolderColorSchema,
  image: folderImageSchema.nullable().optional(),
  parentId: memoryFolderIdSchema.nullable().optional(),
  position: folderPositionSchema.optional(),
});

export const MEMORY_FOLDER_DEFAULT_COLOR = "blue";

export const memoryFolderToolSchema = createMemoryFolderSchema.extend({
  color: memoryFolderColorSchema.default(MEMORY_FOLDER_DEFAULT_COLOR),
});

export const updateMemoryFolderSchema = z
  .object({
    name: memoryFolderNameSchema,
    color: memoryFolderColorSchema,
    image: folderImageSchema.nullable(),
    parentId: memoryFolderIdSchema.nullable(),
    position: folderPositionSchema,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");

export const memoryFolderUpdateToolSchema = z.object({
  folder: z.string().trim().min(1).max(64),
  name: memoryFolderNameSchema.optional(),
  color: memoryFolderColorSchema.optional(),
  image: folderImageSchema.nullable().optional(),
  parentId: memoryFolderIdSchema.nullable().optional(),
  position: folderPositionSchema.optional(),
});

const folderRoleIdsSchema = z.array(z.string().trim().min(1).max(64));

export const createRestrictedMemoryFolderSchema = createMemoryFolderSchema.extend({ roleIds: folderRoleIdsSchema });

export const updateMemoryFolderAccessSchema = z.object({ roleIds: folderRoleIdsSchema.nullable() });

export const memoryAgentSchema = z
  .string()
  .trim()
  .min(1)
  .max(121)
  .refine((agent) => {
    const [root, name] = agentPath(agent);
    return !name.includes("/") && [root, name].every((part) => part.length <= 60 && agentKey(part) !== "");
  }, "Use um nome com letras latinas ou números, ou plataforma/nome, como Grok/QA.");

export const MEMORY_BULK_LIMIT = 200;
