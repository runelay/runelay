import {
  type BulkSkillFolderInput,
  MEMORY_BULK_LIMIT,
  type Page,
  type SkillListItemView,
  type SkillView,
} from "@runelay/shared";
import { type InfiniteData, type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError, translatePlural } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { moveSkillsToFolder, skillQuery } from "@/modules/skills/api/skills.api";

type SkillPages = InfiniteData<Page<SkillListItemView>, number>;

const moveInBatches = async ({ slugs, folderId }: BulkSkillFolderInput) => {
  let updated = 0;
  for (let start = 0; start < slugs.length; start += MEMORY_BULK_LIMIT) {
    try {
      const batch = { slugs: slugs.slice(start, start + MEMORY_BULK_LIMIT), folderId };
      updated += (await moveSkillsToFolder(batch)).updated;
    } catch (error) {
      if (start === 0) throw error;
      return { updated, error };
    }
  }
  return { updated, error: null };
};

export const useMoveSkills = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: moveInBatches,
    onMutate: async ({ slugs, folderId }: BulkSkillFolderInput) => {
      await queryClient.cancelQueries({ queryKey: ["skills", "list"] });
      const lists = queryClient.getQueriesData<SkillPages>({ queryKey: ["skills", "list"] });
      queryClient.setQueriesData<SkillPages>({ queryKey: ["skills", "list"] }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.map((item) => (slugs.includes(item.slug) ? { ...item, folderId } : item)),
              })),
            }
          : data,
      );
      const details = slugs.map((slug): [QueryKey, SkillView | undefined] => {
        const key = skillQuery(slug).queryKey;
        const skill = queryClient.getQueryData(key);
        if (skill) queryClient.setQueryData(key, { ...skill, folderId });
        return [key, skill];
      });
      return { lists, details };
    },
    onSuccess: ({ updated, error }) => {
      toast(translatePlural("skills.folders.moved", updated));
      if (error) toast(translateError(error), "error");
    },
    onError: (error, _input, previous) => {
      for (const [key, data] of [...(previous?.lists ?? []), ...(previous?.details ?? [])])
        queryClient.setQueryData(key, data);
      toast(translateError(error), "error");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["skills", "list"] });
      queryClient.invalidateQueries({ queryKey: ["skills", "detail"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "folders"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
    },
  });
};
