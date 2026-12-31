import type { SkillView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Textarea } from "@/components/ui/form/textarea";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { UnifiedDiff } from "@/modules/knowledge/proposal-comparison";
import { skillQuery, updateSkill } from "@/modules/skills/api/skills.api";
import { SkillTemplate } from "./skill-template";

interface SkillEditorProps {
  skill: SkillView;
  onClose: () => void;
}

export function SkillEditor({ skill, onClose }: SkillEditorProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [base, setBase] = useState(skill.body);
  const [draft, setDraft] = useState(skill.body);
  const dirty = draft !== skill.body;
  const conflict = dirty && base !== skill.body;

  const save = useMutation({
    mutationFn: () => updateSkill(skill.slug, { body: draft }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      queryClient.setQueryData(skillQuery(skill.slug).queryKey, updated);
      queryClient.invalidateQueries({ queryKey: ["skills", "list"] });
      toast(translate("skills.body.saved"));
      onClose();
    },
    onError: (error) => toast(translateError(error), "error"),
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !conflict && !save.isPending) save.mutate();
      }}
      className="flex min-w-0 flex-col gap-3"
    >
      {!draft && <SkillTemplate onUse={setDraft} />}
      <Textarea
        aria-label={t("knowledge.body")}
        value={draft}
        readOnly={save.isPending}
        onChange={(event) => setDraft(event.target.value)}
        className="min-h-[50dvh] font-mono leading-relaxed md:text-[12px]"
        autoFocus
      />
      <p className="text-xs text-pretty text-muted-foreground">{t("knowledge.requiresHint")}</p>
      {conflict && !save.isPending && (
        <div role="status" className="flex min-w-0 flex-col gap-2 text-[13px]">
          <p className="font-medium">{t("skills.body.conflict")}</p>
          <div className="max-h-72 overflow-auto rounded-lg bg-muted/50 leading-5">
            <UnifiedDiff before={skill.body} after={draft} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="glass" onClick={onClose}>
              {t("memory.editor.useLatest")}
            </Button>
            <Button type="button" variant="glass" onClick={() => setBase(skill.body)}>
              {t("memory.editor.keepDraft")}
            </Button>
          </div>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="glass" onClick={onClose} disabled={save.isPending}>
          {t("skills.body.cancel")}
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!dirty || conflict}>
          {t("skills.body.save")}
        </Button>
      </div>
    </form>
  );
}
