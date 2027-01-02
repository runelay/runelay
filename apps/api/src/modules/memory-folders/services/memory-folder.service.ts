import {
  type CreateMemoryFolderInput,
  type CreateRestrictedMemoryFolderInput,
  fail,
  type MemoryFolderView,
  ok,
  type Result,
  type UpdateMemoryFolderAccessInput,
  type UpdateMemoryFolderInput,
} from "@runelay/shared";
import type { AuthMethod } from "@/modules/auth/types/auth.types";
import { authored } from "@/modules/knowledge/repositories/event.repository";
import { MEMORY_PINNED_CONTENT_MESSAGE } from "@/modules/memories/constants/memory.constants";
import {
  FOLDER_ACCESS_OWN_ROLE_MESSAGE,
  FOLDER_ACCESS_ROLES_MESSAGE,
  FOLDER_ACCESS_ROOT_MESSAGE,
  FOLDER_MOVE_IN_FORBIDDEN_MESSAGE,
  FOLDER_MOVE_OUT_FORBIDDEN_MESSAGE,
  FOLDER_NESTING_MESSAGE,
  FOLDER_RESTRICTED_DELETE_MESSAGE,
  FOLDER_RESTRICTED_MOVE_MESSAGE,
  FOLDER_SELF_PARENT_MESSAGE,
  FOLDER_WITH_CHILDREN_MESSAGE,
  folderAmbiguousMessage,
  folderMissingMessage,
  folderTakenMessage,
} from "@/modules/memory-folders/constants/memory-folder.constants";
import {
  deleteFolderRow,
  describeFolderSlot,
  findFolder,
  findFolderByRef,
  findFolderView,
  holdsPinnedMemory,
  insertFolder,
  listFolders,
  updateFolderRoles,
  updateFolderRow,
} from "@/modules/memory-folders/repositories/memory-folder.repository";
import type { MemoryFolderRow } from "@/modules/memory-folders/types/memory-folder.types";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { ensureAssignableRoles } from "@/modules/organizations/services/role-access.service";
import { foldText } from "@/shared/utils/fold-text";

export { listFolders as listMemoryFolders } from "@/modules/memory-folders/repositories/memory-folder.repository";

export const searchMemoryFolders = (organizationId: string, viewerId: string | null, query = "") => {
  const folders = listFolders(organizationId, viewerId);
  if (folders.error || !query) return folders;
  const wanted = foldText(query);
  return ok(folders.data.filter(({ name }) => foldText(name).includes(wanted)));
};

const folderNotFound = (id: string) => fail("MEMORY_FOLDER_NOT_FOUND", `Pasta "${id}" não encontrada.`);

const requireFolder = (organizationId: string, id: string, viewerId: string | null): Result<MemoryFolderRow> => {
  const folder = findFolder(organizationId, id, viewerId);
  if (folder.error) return folder;
  return folder.data ? ok(folder.data) : folderNotFound(id);
};

const viewOf = (organizationId: string, id: string, viewerId: string | null): Result<MemoryFolderView> => {
  const view = findFolderView(organizationId, id, viewerId);
  if (view.error) return view;
  return view.data ? ok(view.data) : folderNotFound(id);
};

const checkPlacement = (
  organizationId: string,
  id: string,
  parentId: string | null,
  name: string,
  viewerId: string | null,
): Result<null> => {
  if (parentId === id) return fail("INVALID_INPUT", FOLDER_SELF_PARENT_MESSAGE);
  if (parentId) {
    const parent = requireFolder(organizationId, parentId, viewerId);
    if (parent.error) return parent;
    if (parent.data.parentId) return fail("INVALID_INPUT", FOLDER_NESTING_MESSAGE);
  }
  const slot = describeFolderSlot(organizationId, id, parentId, name);
  if (slot.error) return slot;
  if (parentId && slot.data.children > 0) return fail("INVALID_INPUT", FOLDER_WITH_CHILDREN_MESSAGE);
  return slot.data.taken ? fail("ALREADY_EXISTS", folderTakenMessage(name)) : ok(null);
};

export const ensureMemoryFolder = (
  organizationId: string,
  folderId: string | null | undefined,
  viewerId: string | null = null,
): Result<null> => {
  if (!folderId) return ok(null);
  const folder = requireFolder(organizationId, folderId, viewerId);
  return folder.error ? folder : ok(null);
};

export const resolveMemoryFolder = (
  organizationId: string,
  ref: string,
  viewerId: string | null = null,
): Result<MemoryFolderRow> => {
  const matches = findFolderByRef(organizationId, ref.trim(), viewerId);
  if (matches.error) return matches;
  const [first] = matches.data;
  if (first) {
    const named = matches.data.filter(({ matched }) => matched === "name");
    if (first.matched === "name" && first.parentId && named.length > 1) {
      return fail(
        "INVALID_INPUT",
        folderAmbiguousMessage(
          ref.trim(),
          named.map(({ parentName, name }) => `${parentName} / ${name}`),
        ),
      );
    }
    const { parentName: _parentName, matched: _matched, ...folder } = first;
    return ok(folder);
  }
  const folders = listFolders(organizationId, viewerId);
  if (folders.error) return folders;
  return fail(
    "MEMORY_FOLDER_NOT_FOUND",
    folderMissingMessage(
      ref,
      folders.data.map((item) => item.name),
    ),
  );
};

export const createMemoryFolder = (
  organizationId: string,
  input: CreateMemoryFolderInput,
  viewerId: string | null = null,
): Result<MemoryFolderView> => {
  const id = crypto.randomUUID();
  const placed = checkPlacement(organizationId, id, input.parentId ?? null, input.name, viewerId);
  if (placed.error) return placed;
  const inserted = insertFolder(organizationId, id, input);
  return inserted.error ? inserted : viewOf(organizationId, id, viewerId);
};

const ensureRestrictedMove = (
  organizationId: string,
  current: MemoryFolderRow,
  parentId: string,
  viewerId: string | null,
  authMethod: AuthMethod,
): Result<null> => {
  if (current.parentId === parentId) return ok(null);
  const parent = requireFolder(organizationId, parentId, viewerId);
  if (parent.error) return parent;
  if (current.restricted && !current.parentId) return fail("INVALID_INPUT", FOLDER_RESTRICTED_MOVE_MESSAGE);
  if (!current.restricted && !parent.data.restricted) return ok(null);
  const message = current.restricted ? FOLDER_MOVE_OUT_FORBIDDEN_MESSAGE : FOLDER_MOVE_IN_FORBIDDEN_MESSAGE;
  if (authMethod !== "session") return fail("FORBIDDEN", message);
  const allowed = ensurePermission(organizationId, viewerId, "roles.manage", message);
  return allowed.error ? allowed : ok(null);
};

export const updateMemoryFolder = (
  organizationId: string,
  id: string,
  input: UpdateMemoryFolderInput,
  viewerId: string | null = null,
  authMethod: AuthMethod = "api_key",
): Result<MemoryFolderView> => {
  const current = requireFolder(organizationId, id, viewerId);
  if (current.error) return current;
  if (input.name !== undefined || input.parentId !== undefined) {
    const parentId = input.parentId === undefined ? current.data.parentId : input.parentId;
    const placed = checkPlacement(organizationId, id, parentId, input.name ?? current.data.name, viewerId);
    if (placed.error) return placed;
  }
  if (input.parentId) {
    const moved = ensureRestrictedMove(organizationId, current.data, input.parentId, viewerId, authMethod);
    if (moved.error) return moved;
  }
  const updated = updateFolderRow(organizationId, id, input);
  return updated.error ? updated : viewOf(organizationId, id, viewerId);
};

const ACCESS_MESSAGES = { roles: FOLDER_ACCESS_ROLES_MESSAGE, ownRole: FOLDER_ACCESS_OWN_ROLE_MESSAGE };

export const createRestrictedMemoryFolder = (
  organizationId: string,
  viewerId: string | null,
  { roleIds, ...input }: CreateRestrictedMemoryFolderInput,
): Result<MemoryFolderView> => {
  if (input.parentId) return fail("INVALID_INPUT", FOLDER_ACCESS_ROOT_MESSAGE);
  const chosen = [...new Set(roleIds)];
  const valid = ensureAssignableRoles(organizationId, viewerId, chosen, chosen, ACCESS_MESSAGES);
  if (valid.error) return valid;
  const id = crypto.randomUUID();
  const placed = checkPlacement(organizationId, id, null, input.name, viewerId);
  if (placed.error) return placed;
  const inserted = insertFolder(organizationId, id, input, chosen);
  return inserted.error ? inserted : viewOf(organizationId, id, viewerId);
};

export const updateMemoryFolderAccess = (
  organizationId: string,
  viewerId: string | null,
  id: string,
  { roleIds }: UpdateMemoryFolderAccessInput,
): Result<MemoryFolderView> => {
  const folder = requireFolder(organizationId, id, viewerId);
  if (folder.error) return folder;
  if (folder.data.parentId) return fail("INVALID_INPUT", FOLDER_ACCESS_ROOT_MESSAGE);
  const chosen = roleIds && [...new Set(roleIds)];
  if (chosen) {
    const valid = ensureAssignableRoles(organizationId, viewerId, chosen, chosen, ACCESS_MESSAGES);
    if (valid.error) return valid;
  }
  const updated = updateFolderRoles(organizationId, id, chosen);
  return updated.error ? updated : viewOf(organizationId, id, viewerId);
};

export const deleteMemoryFolder = (
  organizationId: string,
  id: string,
  viewerId: string | null = null,
  authMethod: AuthMethod = "api_key",
): Result<null> => {
  const folder = requireFolder(organizationId, id, viewerId);
  if (folder.error) return folder;
  const pinned = authMethod === "session" ? ok(false) : holdsPinnedMemory(organizationId, id);
  if (pinned.error) return pinned;
  if (pinned.data) return fail("FORBIDDEN", MEMORY_PINNED_CONTENT_MESSAGE);
  const { restricted, parentId } = folder.data;
  if (restricted && !parentId) return fail("INVALID_INPUT", FOLDER_RESTRICTED_DELETE_MESSAGE);
  const deleted = authored(organizationId, () => deleteFolderRow(organizationId, id, restricted ? parentId : null));
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : folderNotFound(id);
};
