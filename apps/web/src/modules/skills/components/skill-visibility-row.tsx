import type { SkillView, Visibility } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { VisibilityFact } from "@/modules/knowledge/visibility-fact";
import { skillQuery, updateSkill } from "@/modules/skills/api/skills.api";

interface SkillVisibilityRowProps {
  skill: SkillView;
}

export function SkillVisibilityRow({ skill }: SkillVisibilityRowProps) {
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
      onChange={(visibility) => change.mutate(visibility)}
    />
  );
}
