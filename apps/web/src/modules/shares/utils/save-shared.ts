import type { ShareKind } from "@runelay/shared";
import { importedItem } from "@runelay/shared/share-import";
import { ApiError } from "@/lib/api-client";
import { createMemory } from "@/modules/memory/api/memories.api";
import { createSecret } from "@/modules/secrets/api/secrets.api";
import { createSkill } from "@/modules/skills/api/skills.api";
import type { SharedItem } from "./shared-item";

const NAME_ATTEMPTS = 20;

const SAVED_PATH: Record<ShareKind, string> = { secret: "/secrets?item=", memory: "/memory/", skill: "/skills/" };

export const savedPath = (kind: ShareKind, id: string) => `${SAVED_PATH[kind]}${encodeURIComponent(id)}`;

const create = async (
  { kind, payload }: SharedItem,
  name: { host: string; attempt: number },
  folderId: string | null,
) => {
  if (kind === "secret") return (await createSecret(importedItem(kind, payload, name))).id;
  if (kind === "memory") return (await createMemory(importedItem(kind, payload, name))).slug;
  return (await createSkill({ ...importedItem(kind, payload, name), ...(folderId && { folderId }) })).slug;
};

export const saveShared = async (
  item: SharedItem,
  host: string,
  skillFolderId: string | null = null,
  attempt = 1,
): Promise<string> => {
  try {
    return await create(item, { host, attempt }, skillFolderId);
  } catch (error) {
    const taken = error instanceof ApiError && error.code === "ALREADY_EXISTS";
    if (!taken || attempt === NAME_ATTEMPTS) throw error;
    return saveShared(item, host, skillFolderId, attempt + 1);
  }
};
