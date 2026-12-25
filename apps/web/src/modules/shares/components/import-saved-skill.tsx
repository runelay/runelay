import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { skillQuery, updateSkill } from "@/modules/skills/api/skills.api";

interface ImportSavedSkillProps {
  slug: string;
  onOpen: () => void;
}

export function ImportSavedSkill({ slug, onOpen }: ImportSavedSkillProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const enable = useMutation({
    mutationFn: () => updateSkill(slug, { enabled: true }),
    onSuccess: (skill) => {
      queryClient.setQueryData(skillQuery(slug).queryKey, skill);
      void queryClient.invalidateQueries({ queryKey: ["skills", "list"] });
    },
    onError: (error) => toast(translateError(error), "error"),
  });
  const enabled = enable.isSuccess;

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="text-sm text-pretty">
        {t(enabled ? "shares.page.enabled" : "shares.import.skillOff")}
      </p>
      <div className="flex gap-2">
        <Button variant={enabled ? "default" : "glass"} onClick={onOpen} className="h-11 flex-1 text-sm sm:h-10">
          {t("shares.page.openSaved")}
        </Button>
        {!enabled && (
          <Button
            loading={enable.isPending}
            onClick={() => enable.mutate()}
            className="h-11 flex-1 text-sm font-semibold sm:h-10"
          >
            {t("shares.page.enable")}
          </Button>
        )}
      </div>
    </div>
  );
}
