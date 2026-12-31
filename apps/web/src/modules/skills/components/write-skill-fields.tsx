import { SKILL_DOCUMENT_LIMIT } from "@runelay/shared";
import { useRef } from "react";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { SkillTemplate } from "./skill-template";

export interface SkillDraft {
  name: string;
  description: string;
  body: string;
}

interface WriteSkillFieldsProps {
  draft: SkillDraft;
  disabled: boolean;
  onChange: (draft: SkillDraft) => void;
}

export function WriteSkillFields({ draft, disabled, onChange }: WriteSkillFieldsProps) {
  const t = useT();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  return (
    <fieldset disabled={disabled} className={cn(SENSITIVE_CLASS, "flex min-w-0 flex-col gap-4")}>
      <Field label={t("memory.fields.name")}>
        <Input
          required
          maxLength={200}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </Field>
      <Field label={t("memory.fields.description")} hint={t("skills.add.descriptionHint")}>
        <Input
          maxLength={2000}
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </Field>
      <Field label={t("memory.fields.body")} hint={t("knowledge.requiresHint")}>
        <Textarea
          ref={bodyRef}
          required
          maxLength={SKILL_DOCUMENT_LIMIT}
          value={draft.body}
          placeholder={t("skills.add.bodyPlaceholder")}
          className="min-h-48 resize-y md:text-[13px]"
          onChange={(event) => onChange({ ...draft, body: event.target.value })}
        />
      </Field>
      {!draft.body && (
        <SkillTemplate
          onUse={(body) => {
            onChange({ ...draft, body });
            bodyRef.current?.focus();
          }}
        />
      )}
    </fieldset>
  );
}
