import { z } from "zod";
import { memoryAgentSchema, memoryFolderIdSchema, memoryFolderRefSchema } from "../memories/memory-folder.schema";
import { memorySlugSchema } from "../memories/memory.schema";
import { paginationSchema } from "../pagination/pagination.schema";
import { skillSlugSchema } from "../skills/skill.schema";
import { sourceNameSchema } from "../sources/source.schema";
import { hidesText, holdsSecret, isSafeText } from "./safe-text";

const UNSAFE_TEXT_MESSAGE = "Remova credenciais e dados pessoais antes de salvar.";
const SECRET_TEXT_MESSAGE = "Remova as credenciais antes de salvar.";
const HIDDEN_TEXT_MESSAGE =
  "O texto tem caracteres invisíveis. Remova-os antes de salvar. Alguns emojis de bandeira, como o da Escócia, também usam esses caracteres.";

export const KNOWLEDGE_REASON_MAX = 500;
export const KNOWLEDGE_BODY_MAX = 100_000;

export const knowledgeIdSchema = z.string().regex(/^[0-9a-f]{32}$/, "Identificador inválido.");
export const knowledgeKindSchema = z.enum(["memory", "skill"]);

const revisionSchema = z.number().int().min(1);
const searchSchema = z.string().trim().max(200).optional();

const safeText = (max: number) => z.string().trim().min(1).max(max).refine(isSafeText, UNSAFE_TEXT_MESSAGE);
const readableText = (max: number) => safeText(max).refine((value) => !hidesText(value), HIDDEN_TEXT_MESSAGE);

export const knowledgeSettingsSchema = z.object({ requireReview: z.boolean() });

export const knowledgeDecisionSchema = z.object({
  action: z.enum(["confirm", "review", "archive", "supersede", "exception"]),
  reason: safeText(KNOWLEDGE_REASON_MAX),
  revision: revisionSchema,
  itemId: knowledgeIdSchema.optional(),
  target: memorySlugSchema.optional(),
  targetId: knowledgeIdSchema.optional(),
  targetRevision: revisionSchema.optional(),
  until: z.iso.datetime({ offset: true }).optional(),
});

export const decisionTargetsSchema = paginationSchema.extend({
  action: z.enum(["supersede", "exception"]),
  q: searchSchema,
});

export const knowledgeNetworkSchema = paginationSchema.extend({
  folderId: memoryFolderIdSchema.optional(),
  q: searchSchema,
});

export const knowledgeConflictsSchema = paginationSchema.extend({
  reason: z.enum(["conflict", "repeated"]).optional(),
  folderId: memoryFolderIdSchema.optional(),
  slug: memorySlugSchema.optional(),
  q: searchSchema,
});

export const knowledgeConflictPairSchema = knowledgeConflictsSchema.extend({
  itemId: knowledgeIdSchema,
  otherId: knowledgeIdSchema,
});

export const dismissConflictSchema = z.object({
  itemId: knowledgeIdSchema,
  revision: revisionSchema,
  targetId: knowledgeIdSchema,
  targetRevision: revisionSchema,
});

export const resolveConflictSchema = z.object({
  keepId: knowledgeIdSchema,
  keepRevision: revisionSchema,
  dropId: knowledgeIdSchema,
  dropRevision: revisionSchema,
  body: z
    .string()
    .trim()
    .min(1)
    .max(KNOWLEDGE_BODY_MAX)
    .refine((value) => !holdsSecret(value), SECRET_TEXT_MESSAGE)
    .refine((value) => !hidesText(value), HIDDEN_TEXT_MESSAGE)
    .optional(),
  reason: safeText(KNOWLEDGE_REASON_MAX).optional(),
});

export const restoreSkillSchema = z.object({ revision: revisionSchema, expectedRevision: revisionSchema });

export const skillResponsibilitySchema = z.object({
  action: z.enum(["take", "leave"]),
  itemId: knowledgeIdSchema,
  expectedRevision: revisionSchema,
});

export const listResponsibilitiesSchema = paginationSchema.extend({ q: searchSchema });

const proposalText = {
  title: readableText(200),
  body: readableText(KNOWLEDGE_BODY_MAX),
  reason: readableText(KNOWLEDGE_REASON_MAX),
};

const draftFields = {
  ...proposalText,
  folderId: memoryFolderIdSchema.nullish(),
  baseRevision: revisionSchema.nullish(),
};

export const createProposalSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("memory"), slug: memorySlugSchema, ...draftFields }),
  z.object({ kind: z.literal("skill"), slug: skillSlugSchema, ...draftFields }),
]);

export const changeProposalSchema = z
  .object({
    action: z.enum(["edit", "submit", "withdraw", "approve", "reject"]),
    updatedAt: z.string().min(1).max(40),
    title: proposalText.title.optional(),
    body: proposalText.body.optional(),
    reason: proposalText.reason.optional(),
    baseRevision: revisionSchema.optional(),
  })
  .refine(
    ({ action, title, body, reason, baseRevision }) =>
      action === "edit" || [title, body, reason, baseRevision].every((value) => value === undefined),
    "Só a edição muda o texto da proposta.",
  );

export const listProposalsSchema = paginationSchema.extend({
  limit: z.coerce.number().int().min(1).max(20).default(20),
  q: searchSchema,
  kind: knowledgeKindSchema.optional(),
  state: z.enum(["draft", "pending", "approved", "rejected", "withdrawn"]).optional(),
});

export const knowledgeTimelineSchema = paginationSchema
  .extend({
    scope: z.literal("memories").optional(),
    event: z.enum(["created", "edited", "decision", "review"]).optional(),
    kind: knowledgeKindSchema.optional(),
    folderId: memoryFolderIdSchema.optional(),
    slug: z.string().trim().min(1).max(200).optional(),
    memberIds: z
      .string()
      .transform((value) => value.split(",").filter(Boolean))
      .pipe(z.array(z.string().max(64)).min(1).max(50))
      .optional(),
    q: searchSchema,
    days: z.coerce.number().int().min(1).max(30).default(30),
  })
  .refine(({ scope, event }) => !scope || event !== "review", "Filtro inválido.");

export const knowledgeInsightsSchema = z.object({
  days: z.coerce
    .number()
    .refine((days) => days === 7 || days === 30, "Período inválido.")
    .default(7),
});

export const assistSchema = z
  .object({
    intent: z.string().trim().min(1).max(1000),
    folder: memoryFolderRefSchema.optional(),
    project: memoryFolderRefSchema.optional(),
    agent: memoryAgentSchema.optional(),
    sources: z.array(sourceNameSchema).max(8).default([]),
    maxChars: z.number().int().min(64).max(12_000).default(4_000),
    limit: z.number().int().min(1).max(10).default(3),
  })
  .refine(
    ({ folder, project, agent }) => [folder, project, agent].filter(Boolean).length < 2,
    "Escolha só uma opção entre folder, project e agent.",
  );
