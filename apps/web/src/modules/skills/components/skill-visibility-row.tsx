import type { SkillView, Visibility } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { skillQuery, updateSkill } from "@/modules/skills/api/skills.api";
import { VisibilityRow } from "@/modules/teams/components/visibility-row";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";

interface SkillVisibilityRowProps {
  skill: SkillView;
}

export function SkillVisibilityRow({ skill }: SkillVisibilityRowProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const canPrivatize = useCanPrivatize("skills");
  const rowRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const detailKey = skillQuery(skill.slug).queryKey;

  const change = useMutation({
    mutationFn: (visibility: Visibility) => updateSkill(skill.slug, { visibility }),
    onMutate: (visibility) => {
      const previous = queryClient.getQueryData(detailKey);
      if (previous) queryClient.setQueryData(detailKey, { ...previous, visibility });
      return previous;
    },
    onSuccess: (updated) => {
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

  const choose = (next: Visibility) => {
    if (next === "shared" && !canPrivatize) {
      setConfirming(true);
      return;
    }
    change.mutate(next);
  };

  return (
    <div ref={rowRef}>
      <VisibilityRow area="skills" value={skill.visibility} onChange={choose} />
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        anchorRef={rowRef}
        title={t("skills.share.title", { name: skill.name })}
        description={t("skills.share.description")}
        confirmLabel={t("skills.share.confirm")}
        onConfirm={() => change.mutate("shared")}
      />
    </div>
  );
}
