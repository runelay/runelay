import { z } from "zod";
import { memoryAgentSchema, memoryFolderRefSchema } from "../memories/memory-folder.schema";

export const contextClientSchema = z.enum(["claude", "codex", "grok", "cursor"]);

export const contextSearchSchema = z.object({
  query: z.string().trim().min(1).max(300),
  kind: z.enum(["memory", "skill"]).optional(),
  folder: memoryFolderRefSchema.optional(),
  agent: memoryAgentSchema.optional(),
  limit: z.coerce.number().int().min(1).max(30).default(8),
});

export const contextBriefScopeSchema = z.enum(["full", "index"]);

export const contextBriefSchema = z.object({
  client: contextClientSchema.optional(),
  folder: memoryFolderRefSchema.optional(),
  scope: contextBriefScopeSchema.default("full"),
});
