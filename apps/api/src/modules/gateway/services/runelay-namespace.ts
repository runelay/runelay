import {
  addConnectionToolSchema,
  agentMemoryShareSchema,
  agentMemorySlug,
  agentSecretShareSchema,
  agentSkillShareSchema,
  assistSchema,
  type BulkUpdateView,
  catalogSearchToolSchema,
  changeProposalSchema,
  contextSearchSchema,
  createAgentSecretSchema,
  createPolicySchema,
  createProposalSchema,
  detectSourceAuthSchema,
  fail,
  installCatalogToolSchema,
  knowledgeIdSchema,
  knowledgeInsightsSchema,
  listApprovalsSchema,
  type ListMemoriesInput,
  listProposalsSchema,
  MEMORY_FOLDER_NONE,
  memoryFolderToolSchema,
  memoryFolderUpdateToolSchema,
  memoryImportToolSchema,
  type MemoryListToolInput,
  memoryListToolSchema,
  memorySlugSchema,
  type MemoryUpdateToolInput,
  memoryUpdateToolSchema,
  memoryWriteSchema,
  ok,
  type ReadSecretInput,
  readSecretSchema,
  recordIdSchema,
  removeConnectionToolSchema,
  type Result,
  type SecretValueView,
  skillFileSchema,
  skillSlugSchema,
  skillWriteSchema,
  type TeamPermission,
  updatePolicyToolSchema,
  type Visibility,
} from "@runelay/shared";
import { z } from "zod";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall, trackedItemOf } from "@/modules/activity/repositories/activity.repository";
import { allowSharing, itemVisibility } from "@/modules/agent-settings/services/agent-visibility.service";
import type { AgentItemsTable, ItemAuthor } from "@/modules/agent-settings/types/agent-settings.types";
import { assist } from "@/modules/context/services/assist.service";
import { searchContext } from "@/modules/context/services/context.service";
import {
  CODEMODE_MESSAGES,
  CREATE_SECRET_TOOL,
  LIST_SECRETS_TOOL,
  READ_SECRET_TOOL,
} from "@/modules/gateway/constants/codemode.constants";
import {
  addConnection,
  installCatalog,
  removeConnection,
  searchCatalog,
} from "@/modules/gateway/services/agent-connections.service";
import { createAgentSecret } from "@/modules/gateway/services/agent-secrets.service";
import type { GatewayCaller, ToolFn } from "@/modules/gateway/types/gateway.types";
import { writingAs } from "@/modules/knowledge/repositories/event.repository";
import { describeInsights } from "@/modules/knowledge/services/insight.service";
import {
  changeProposal,
  createProposal,
  listProposals,
  readProposal,
} from "@/modules/knowledge/services/proposal.service";
import { describeCapabilities } from "@/modules/knowledge/services/settings.service";
import type { KnowledgeCaller } from "@/modules/knowledge/types/knowledge.types";
import {
  deleteMemory,
  findMemory,
  folderIdOf,
  importMemoryItems,
  listMemories,
  listMemoryVersions,
  moveMemories,
  setMemoriesVisibility,
  updateMemory,
  writeMemory,
} from "@/modules/memories/services/memory.service";
import { withStoredImage } from "@/modules/memory-folders/services/folder-image.service";
import {
  createMemoryFolder,
  listMemoryFolders,
  resolveMemoryFolder,
  updateMemoryFolder,
} from "@/modules/memory-folders/services/memory-folder.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { POLICY_WRITE_ACCESS } from "@/modules/policies/constants/policy.constants";
import { getApproval, listApprovals } from "@/modules/policies/services/approval.service";
import { ensureGovernance } from "@/modules/policies/services/governance-access.service";
import { createPolicy, deletePolicy, listPolicies, updatePolicy } from "@/modules/policies/services/policy.service";
import { readApprovedSecrets } from "@/modules/secrets/services/secret-gate.service";
import { createSecretWait } from "@/modules/secrets/services/secret-wait";
import { listGrantedSecrets } from "@/modules/secrets/services/secret.service";
import type { SecretWait } from "@/modules/secrets/types/secret.types";
import {
  shareMemoryForAgent,
  shareSecretForAgent,
  shareSkillForAgent,
} from "@/modules/shares/services/agent-share.service";
import {
  allowSkill,
  deleteSkill,
  findSkill,
  findSkillFile,
  writeSkill,
  writeSkillFile,
} from "@/modules/skills/services/skill.service";
import { listAgentSources } from "@/modules/sources/services/agent-source-view.service";
import { detectSourceAuth } from "@/modules/sources/services/auth-detection.service";
import { allowVisibility } from "@/shared/utils/visibility";

export const permitted = <T>(
  { organizationId, viewerId }: GatewayCaller,
  permission: TeamPermission,
  run: () => Result<T>,
): Result<T> => {
  const allowed = ensurePermission(organizationId, viewerId, permission);
  return allowed.error ? allowed : run();
};

export const permittedWrite = async <T>(
  caller: GatewayCaller,
  permission: TeamPermission,
  visibility: Visibility | undefined,
  run: () => Result<T>,
): Promise<Result<T>> => {
  const allowed = await allowVisibility(visibility, caller.viewerId);
  return allowed.error ? allowed : permitted(caller, permission, run);
};

const knowledgeCaller = ({ organizationId, apiKeyId, viewerId }: GatewayCaller): KnowledgeCaller => ({
  organizationId,
  apiKeyId,
  viewerId,
  authMethod: "api_key",
});

export const trackedMethod =
  <S extends z.ZodType>(
    caller: GatewayCaller,
    schema: S,
    label: (input: z.infer<S>) => [source: string, tool: string],
    run: (input: z.infer<S>) => Result<unknown> | Promise<Result<unknown>>,
  ): ToolFn =>
  async (args = {}) => {
    const parsed = schema.safeParse(args);
    if (!parsed.success) return fail("INVALID_INPUT", z.prettifyError(parsed.error));
    const { organizationId, apiKeyId, viewerId } = caller;
    const [source, tool] = label(parsed.data);
    const itemBefore = trackedItemOf(organizationId, source, tool);
    const startedAt = performance.now();
    const result = await writingAs(knowledgeCaller(caller), () => run(parsed.data));
    recordToolCall({
      organizationId,
      apiKeyId,
      callerUserId: viewerId,
      source,
      tool,
      itemBefore,
      ok: !result.error,
      errorCode: result.error?.code ?? null,
      durationMs: performance.now() - startedAt,
    });
    return result;
  };

const readSecret = async (
  { organizationId, apiKeyId }: GatewayCaller,
  ref: ReadSecretInput,
  allowWrites: boolean,
  secretWait: SecretWait,
): Promise<Result<SecretValueView>> => {
  if (!allowWrites) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretNeedsApproval);
  if (!apiKeyId) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretNeedsKey);
  const read = await readApprovedSecrets({ organizationId, apiKeyId, refs: [ref], wait: secretWait });
  if (read.error) return read;
  const [secret] = read.data;
  return secret ? ok(secret) : fail("FORBIDDEN", CODEMODE_MESSAGES.secretNotGranted(ref.name));
};

const writeOnly = (allowWrites: boolean, method: string, run: () => Result<unknown> | Promise<Result<unknown>>) =>
  allowWrites ? run() : fail("FORBIDDEN", CODEMODE_MESSAGES.runelayWriteNeedsApproval(method));

const folderFilter = (
  { organizationId, viewerId }: GatewayCaller,
  folder: string | undefined,
): Result<string | undefined> => {
  if (!folder || folder === MEMORY_FOLDER_NONE) return ok(folder);
  const resolved = resolveMemoryFolder(organizationId, folder, viewerId);
  return resolved.error ? resolved : ok(resolved.data.id);
};

const listMemoryPage = (caller: GatewayCaller, { folder, pinned, ...filters }: MemoryListToolInput) => {
  const { organizationId, viewerId } = caller;
  const folderId = folderFilter(caller, folder);
  if (folderId.error) return folderId;
  const pinnedFilter: ListMemoriesInput["pinned"] = pinned === undefined ? undefined : pinned ? "true" : "false";
  return listMemories(organizationId, { ...filters, folder: folderId.data, pinned: pinnedFilter }, viewerId);
};

const updateMemoryBatch = (
  { organizationId, viewerId }: GatewayCaller,
  slugs: string[],
  folderId: string | null | undefined,
  visibility: Visibility | undefined,
): Result<BulkUpdateView> => {
  const moved =
    folderId === undefined ? ok({ updated: 0 }) : moveMemories(organizationId, { slugs, folderId }, viewerId);
  if (moved.error) return moved;
  const changed =
    visibility === undefined
      ? ok({ updated: 0 })
      : setMemoriesVisibility(organizationId, { slugs, visibility }, viewerId);
  if (changed.error) return changed;
  return ok({ updated: Math.max(moved.data.updated, changed.data.updated) });
};

const updateMemories = (
  caller: GatewayCaller,
  { slug, slugs, folder, folderId, visibility, ...fields }: MemoryUpdateToolInput,
) => {
  const target = folderIdOf(caller.organizationId, { folder, folderId }, caller.viewerId);
  if (target.error) return target;
  return permittedWrite<unknown>(caller, "memories.write", visibility, () => {
    const sharing = allowSharing(agentAuthor(caller), "memories", slug ? [slug] : (slugs ?? []), visibility);
    if (sharing.error) return sharing;
    return slug
      ? updateMemory(caller.organizationId, slug, { ...fields, visibility, folderId: target.data }, caller.viewerId)
      : updateMemoryBatch(caller, slugs ?? [], target.data, visibility);
  });
};

const agentAuthor = ({ organizationId, viewerId }: GatewayCaller): ItemAuthor => ({
  organizationId,
  viewerId,
  authMethod: "api_key",
});

export const writeItem = <I extends { slug: string; visibility?: Visibility }, T>(
  caller: GatewayCaller,
  table: AgentItemsTable,
  input: I,
  write: (input: I) => Result<T>,
): Result<T> => {
  const visibility = itemVisibility(agentAuthor(caller), table, input.slug, input.visibility);
  return visibility.error ? visibility : write({ ...input, visibility: visibility.data });
};

const privateImport = (items: { visibility?: Visibility }[]): Visibility | undefined =>
  items.some(({ visibility }) => visibility === "private") ? "private" : undefined;

const policyWrite = <T>(
  { organizationId, viewerId }: GatewayCaller,
  allowWrites: boolean,
  method: string,
  run: () => Result<T>,
) =>
  writeOnly(allowWrites, method, () => {
    const allowed = ensureGovernance(organizationId, viewerId, true, POLICY_WRITE_ACCESS);
    return allowed.error ? allowed : run();
  });

const listSecrets = ({ organizationId, apiKeyId }: GatewayCaller) =>
  apiKeyId ? listGrantedSecrets(organizationId, apiKeyId) : fail("FORBIDDEN", CODEMODE_MESSAGES.secretListNeedsKey);

export const trackedSearchContext = (caller: GatewayCaller) =>
  trackedMethod(
    caller,
    contextSearchSchema,
    () => [RESERVED_SOURCES.runelay, "search_context"],
    (input) => searchContext(caller.organizationId, input, caller.viewerId),
  );

export const runelayNamespace = (
  caller: GatewayCaller,
  { allowWrites = false, secretWait = createSecretWait() }: { allowWrites?: boolean; secretWait?: SecretWait } = {},
) => {
  const { organizationId, viewerId } = caller;
  const { runelay, memories, skills } = RESERVED_SOURCES;
  const agent = knowledgeCaller(caller);
  return {
    search_context: trackedSearchContext(caller),
    assist: trackedMethod(
      caller,
      assistSchema,
      () => [runelay, "assist"],
      (input) => assist(agent, input),
    ),
    knowledge_capabilities: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, "knowledge_capabilities"],
      () => describeCapabilities(agent),
    ),
    knowledge_insights: trackedMethod(
      caller,
      knowledgeInsightsSchema,
      () => [runelay, "knowledge_insights"],
      ({ days }) => describeInsights(agent, days),
    ),
    list_proposals: trackedMethod(
      caller,
      listProposalsSchema,
      () => [runelay, "list_proposals"],
      (input) => listProposals(agent, input),
    ),
    read_proposal: trackedMethod(
      caller,
      z.object({ id: knowledgeIdSchema }),
      () => [runelay, "read_proposal"],
      ({ id }) => readProposal(agent, id),
    ),
    propose_change: trackedMethod(
      caller,
      createProposalSchema,
      () => [runelay, "propose_change"],
      (input) => writeOnly(allowWrites, "propose_change", () => createProposal(agent, input)),
    ),
    change_proposal: trackedMethod(
      caller,
      changeProposalSchema.safeExtend({ id: knowledgeIdSchema }),
      () => [runelay, "change_proposal"],
      ({ id, ...input }) => writeOnly(allowWrites, "change_proposal", () => changeProposal(agent, id, input)),
    ),
    read_memory: trackedMethod(
      caller,
      z.object({ slug: memorySlugSchema }),
      ({ slug }) => [memories, slug],
      ({ slug }) => findMemory(organizationId, slug, viewerId),
    ),
    write_memory: trackedMethod(
      caller,
      memoryWriteSchema,
      (input) => [memories, agentMemorySlug(input)],
      (input) =>
        writeOnly(allowWrites, "write_memory", () =>
          permittedWrite(caller, "memories.write", input.visibility, () =>
            writeItem(caller, "memories", { ...input, slug: agentMemorySlug(input) }, (item) =>
              writeMemory(organizationId, item, undefined, viewerId),
            ),
          ),
        ),
    ),
    import_memory: trackedMethod(
      caller,
      memoryImportToolSchema,
      () => [memories, "import_memory"],
      ({ items }) =>
        writeOnly(allowWrites, "import_memory", async () => {
          const allowed = await permittedWrite(caller, "memories.write", privateImport(items), () => ok(null));
          if (allowed.error) return allowed;
          return ok(
            await importMemoryItems(organizationId, items, viewerId, ({ slug, visibility }) =>
              itemVisibility(agentAuthor(caller), "memories", slug, visibility),
            ),
          );
        }),
    ),
    list_memories: trackedMethod(
      caller,
      memoryListToolSchema,
      () => [memories, "list_memories"],
      (input) => listMemoryPage(caller, input),
    ),
    update_memory: trackedMethod(
      caller,
      memoryUpdateToolSchema,
      ({ slug }) => [memories, slug ?? "update_memory"],
      (input) => writeOnly(allowWrites, "update_memory", () => updateMemories(caller, input)),
    ),
    delete_memory: trackedMethod(
      caller,
      z.object({ slug: memorySlugSchema }),
      ({ slug }) => [memories, slug],
      ({ slug }) =>
        writeOnly(allowWrites, "delete_memory", () =>
          permitted(caller, "memories.delete", () => deleteMemory(organizationId, slug, viewerId)),
        ),
    ),
    list_memory_versions: trackedMethod(
      caller,
      z.object({ slug: memorySlugSchema }),
      ({ slug }) => [memories, slug],
      ({ slug }) => listMemoryVersions(organizationId, slug, viewerId),
    ),
    list_folders: trackedMethod(
      caller,
      z.object({}),
      () => [memories, "list_folders"],
      () => listMemoryFolders(organizationId, viewerId),
    ),
    create_folder: trackedMethod(
      caller,
      memoryFolderToolSchema,
      () => [memories, "create_folder"],
      (input) =>
        writeOnly(allowWrites, "create_folder", () => {
          const allowed = ensurePermission(organizationId, viewerId, "folders.manage");
          if (allowed.error) return allowed;
          return withStoredImage(input, (folder) => createMemoryFolder(organizationId, folder, viewerId));
        }),
    ),
    update_folder: trackedMethod(
      caller,
      memoryFolderUpdateToolSchema,
      () => [memories, "update_folder"],
      ({ folder, ...input }) =>
        writeOnly(allowWrites, "update_folder", () => {
          const allowed = ensurePermission(organizationId, viewerId, "folders.manage");
          if (allowed.error) return allowed;
          const target = resolveMemoryFolder(organizationId, folder, viewerId);
          if (target.error) return target;
          return withStoredImage(input, (fields) =>
            updateMemoryFolder(organizationId, target.data.id, fields, viewerId),
          );
        }),
    ),
    read_skill: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug }) => {
        const allowed = allowSkill(agentAuthor(caller), slug);
        return allowed.error ? allowed : findSkill(organizationId, slug, viewerId, true);
      },
    ),
    read_skill_file: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema, path: z.string().min(1) }),
      ({ slug }) => [skills, slug],
      ({ slug, path }) => {
        const allowed = allowSkill(agentAuthor(caller), slug);
        return allowed.error ? allowed : findSkillFile(organizationId, slug, path, viewerId, true);
      },
    ),
    write_skill: trackedMethod(
      caller,
      skillWriteSchema,
      ({ slug }) => [skills, slug],
      (input) =>
        writeOnly(allowWrites, "write_skill", () =>
          permittedWrite(caller, "skills.write", input.visibility, () =>
            writeItem(caller, "skills", input, (item) => writeSkill(organizationId, item, viewerId)),
          ),
        ),
    ),
    write_skill_file: trackedMethod(
      caller,
      skillFileSchema.extend({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug, ...file }) =>
        writeOnly(allowWrites, "write_skill_file", () =>
          permitted(caller, "skills.write", () => writeSkillFile(organizationId, slug, file, viewerId)),
        ),
    ),
    delete_skill: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug }) =>
        writeOnly(allowWrites, "delete_skill", () =>
          permitted(caller, "skills.delete", () => deleteSkill(organizationId, slug, viewerId)),
        ),
    ),
    read_secret: trackedMethod(
      caller,
      readSecretSchema,
      ({ name }) => [runelay, `${READ_SECRET_TOOL}:${name}`],
      (ref) => readSecret(caller, ref, allowWrites, secretWait),
    ),
    share_memory: trackedMethod(
      caller,
      agentMemoryShareSchema,
      () => [runelay, "agent_share:memory"],
      ({ slug, ...options }) =>
        writeOnly(allowWrites, "share_memory", () => shareMemoryForAgent(caller, slug, options)),
    ),
    share_skill: trackedMethod(
      caller,
      agentSkillShareSchema,
      () => [runelay, "agent_share:skill"],
      ({ slug, ...options }) => writeOnly(allowWrites, "share_skill", () => shareSkillForAgent(caller, slug, options)),
    ),
    share_secret: trackedMethod(
      caller,
      agentSecretShareSchema,
      () => [runelay, "agent_share:secret"],
      ({ validity, ...ref }) =>
        writeOnly(allowWrites, "share_secret", () => shareSecretForAgent(caller, ref, validity, secretWait)),
    ),
    create_secret: trackedMethod(
      caller,
      createAgentSecretSchema,
      ({ name }) => [runelay, `${CREATE_SECRET_TOOL}:${name}`],
      (input) => writeOnly(allowWrites, CREATE_SECRET_TOOL, () => createAgentSecret(caller, input)),
    ),
    list_secrets: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, LIST_SECRETS_TOOL],
      () => listSecrets(caller),
    ),
    list_policies: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, "list_policies"],
      () => listPolicies(organizationId, viewerId),
    ),
    create_policy: trackedMethod(
      caller,
      createPolicySchema,
      () => [runelay, "create_policy"],
      (input) => policyWrite(caller, allowWrites, "create_policy", () => createPolicy(organizationId, input, viewerId)),
    ),
    update_policy: trackedMethod(
      caller,
      updatePolicyToolSchema,
      () => [runelay, "update_policy"],
      ({ id, ...fields }) =>
        policyWrite(caller, allowWrites, "update_policy", () => updatePolicy(organizationId, id, fields, viewerId)),
    ),
    delete_policy: trackedMethod(
      caller,
      recordIdSchema,
      () => [runelay, "delete_policy"],
      ({ id }) => policyWrite(caller, allowWrites, "delete_policy", () => deletePolicy(organizationId, id)),
    ),
    list_approvals: trackedMethod(
      caller,
      listApprovalsSchema,
      () => [runelay, "list_approvals"],
      (input) => listApprovals(organizationId, viewerId, input),
    ),
    read_approval: trackedMethod(
      caller,
      recordIdSchema,
      () => [runelay, "read_approval"],
      ({ id }) => getApproval(organizationId, viewerId, id),
    ),
    list_connections: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, "list_connections"],
      () => listAgentSources(organizationId, viewerId),
    ),
    search_catalog: trackedMethod(
      caller,
      catalogSearchToolSchema,
      () => [runelay, "search_catalog"],
      (input) => searchCatalog(organizationId, input, viewerId),
    ),
    detect_auth: trackedMethod(
      caller,
      detectSourceAuthSchema,
      () => [runelay, "detect_auth"],
      ({ url }) =>
        writeOnly(allowWrites, "detect_auth", () => {
          const allowed = ensurePermission(organizationId, viewerId, "connections.create");
          return allowed.error ? allowed : detectSourceAuth(url);
        }),
    ),
    install_catalog: trackedMethod(
      caller,
      installCatalogToolSchema,
      () => [runelay, "install_catalog"],
      (input) => writeOnly(allowWrites, "install_catalog", () => installCatalog(caller, input)),
    ),
    add_connection: trackedMethod(
      caller,
      addConnectionToolSchema,
      () => [runelay, "add_connection"],
      (input) => writeOnly(allowWrites, "add_connection", () => addConnection(caller, input, secretWait)),
    ),
    remove_connection: trackedMethod(
      caller,
      removeConnectionToolSchema,
      () => [runelay, "remove_connection"],
      ({ name }) => writeOnly(allowWrites, "remove_connection", () => removeConnection(caller, name)),
    ),
  };
};
