import { appError, isSkillEntryPath, SHARE_CIPHERTEXT_MAX, type ShareKind } from "@runelay/shared";
import { findCredentials } from "@runelay/shared/share-review";
import { queryOptions } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { fetchMemory } from "@/modules/memory/api/memories.api";
import { SHARE_COLLECTION } from "@/modules/shares/constants/share-kind.constants";
import { reviewTexts, textsOf } from "@/modules/shares/utils/review-texts";
import type { SharedItem } from "@/modules/shares/utils/shared-item";
import { exportSkill } from "@/modules/skills/api/skills.api";

type ContentKind = Exclude<ShareKind, "secret">;

const SEAL_BYTES = 16;

const readMemory = async (slug: string): Promise<SharedItem> => {
  const { name, description, type, body } = await fetchMemory(slug);
  return { kind: "memory", payload: { name, description, type, body } };
};

const readSkill = async (slug: string): Promise<SharedItem> => {
  const skill = await exportSkill(slug);
  if (!skill) throw new ApiError(appError("SKILL_NOT_FOUND"));
  const { name, description, body, files } = skill;
  return {
    kind: "skill",
    payload: { name, description, body, files: files.filter(({ path }) => !isSkillEntryPath(path)) },
  };
};

const sealedSize = (payload: unknown) =>
  Math.ceil(((new TextEncoder().encode(JSON.stringify(payload)).length + SEAL_BYTES) * 4) / 3);

const credentialsIn = (text: string) => findCredentials(text).map(({ kind, line }) => ({ what: kind, line }));

export const shareContentQuery = (kind: ContentKind, slug: string) =>
  queryOptions({
    queryKey: [SHARE_COLLECTION[kind], "share-content", slug],
    queryFn: async () => {
      const item = await (kind === "memory" ? readMemory(slug) : readSkill(slug));
      return {
        payload: item.payload,
        credentials: await reviewTexts(textsOf(item), credentialsIn),
        fits: sealedSize(item.payload) <= SHARE_CIPHERTEXT_MAX[kind],
      };
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
