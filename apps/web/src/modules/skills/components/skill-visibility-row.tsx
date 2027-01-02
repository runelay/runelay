import type { SkillView, Visibility } from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { VisibilityFact } from "@/modules/knowledge/visibility-fact";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { skillQuery, updateSkill } from "@/modules/skills/api/skills.api";

interface SkillVisibilityRowProps {
  skill: SkillView;
}

export function SkillVisibilityRow({ skill }: SkillVisibilityRowProps) {
  const t = useT();
  const { data: folders } = useQuery(memoryFoldersQuery);
  const folder = findFolder(folders, skill.folderId);
  const restricted = folder?.roleIds ? folder.name : undefined;
  const queryClient = useQueryClient();
  const detailKey = skillQuery(skill.slug).queryKey;

  const change = useMutation({
    mutationFn: (visibility: Visibility) => updateSkill(skill.slug, { visibility }),
    onMutate: (visibility) => {
      const previous = queryClient.getQueryData(detailKey);
      if (previous) queryClient.setQueryData(detailKey, { ...previous, visibility });
      return previous;
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      queryClient.setQueryData(detailKey, updated);
      queryClient.invalidateQueries({ queryKey: ["skills", "list"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "folders"] });
      if (updated.visibility === "shared" && restricted)
        return toast(translate("skills.share.restrictedChanged", { folder: restricted }));
      toast(
        translate(
          updated.visibility === "private" ? "teams.visibility.changedPrivate" : "teams.visibility.changedShared",
        ),
      );
    },
    onError: (error, _visibility, previous) => {
      if (previous) queryClient.setQueryData(detailKey, previous);
      toast(translateError(error), "error");
    },
  });

  return (
    <VisibilityFact
      area="skills"
      name={skill.name}
      value={skill.visibility}
      shareCopy={
        restricted
          ? {
              title: t("skills.share.restrictedTitle", { name: skill.name, folder: restricted }),
              description: t("skills.share.restrictedDescription"),
            }
          : undefined
      }
      onChange={(visibility) => change.mutate(visibility)}
    />
  );
}
