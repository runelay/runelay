import { agentKey, agentPath, fail, ok, type Result } from "@runelay/shared";
import { claimAgentFolder, listAgentFolders } from "@/modules/memory-folders/repositories/memory-folder.repository";
import { createMemoryFolder } from "@/modules/memory-folders/services/memory-folder.service";
import type { AgentFolders } from "@/modules/memory-folders/types/memory-folder.types";
import { ensurePermission } from "@/modules/organizations/services/permission.service";

export const loadAgentFolders = (organizationId: string, agent: string): Result<AgentFolders> => {
  const folders = listAgentFolders(organizationId);
  if (folders.error) return folders;
  const [rootName, name] = agentPath(agent);
  const find = (folderName: string, parentId: string | null) =>
    folders.data.find((folder) => folder.parentId === parentId && agentKey(folder.name) === agentKey(folderName));
  const rootId = find(rootName, null)?.id ?? null;
  const own = (rootId && find(name, rootId)) || null;
  const others = folders.data.filter((folder) => folder.agent === 1 && folder.id !== own?.id).map(({ id }) => id);
  return ok({ rootId, own, others });
};

export const ensureAgentFolder = (
  organizationId: string,
  viewerId: string | null,
  agent: string,
  { rootId, own }: AgentFolders,
): Result<string> => {
  const allowed = ensurePermission(organizationId, viewerId, "folders.manage");
  if (own) {
    if (own.agent === 1 || allowed.error) return ok(own.id);
    const claimed = claimAgentFolder(organizationId, own.id);
    return claimed.error ? claimed : ok(own.id);
  }
  if (allowed.error) return fail(allowed.error.code, allowed.error.message);
  const [rootName, name] = agentPath(agent);
  const root = rootId
    ? ok({ id: rootId })
    : createMemoryFolder(organizationId, { name: rootName, color: "blue" }, viewerId);
  if (root.error) return root;
  const created = createMemoryFolder(organizationId, { name, color: "blue", parentId: root.data.id }, viewerId);
  if (created.error) return created;
  const claimed = claimAgentFolder(organizationId, created.data.id);
  return claimed.error ? claimed : ok(created.data.id);
};
