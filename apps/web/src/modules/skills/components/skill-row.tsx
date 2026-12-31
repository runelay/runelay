import type { SkillListItemView } from "@runelay/shared";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { Switch } from "@/components/ui/form/switch";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";
import { ContextRow } from "@/modules/memory/components/context-row";
import { useSkillToggle } from "@/modules/skills/hooks/use-skill-toggle";

interface SkillRowProps {
  skill: SkillListItemView;
}

export function SkillRow({ skill }: SkillRowProps) {
  const t = useT();
  const toggle = useSkillToggle(skill.slug, skill.name);
  const hidden = useNamesHidden();
  const name = hidden ? maskName(skill.name) : skill.name;

  return (
    <ContextRow
      to="/skills/$slug"
      item={skill}
      icon={PanelSkillsIcon}
      dimmed={!skill.enabled}
      trailing={
        <Switch
          checked={skill.enabled}
          disabled={toggle.isPending}
          label={t(skill.enabled ? "skills.detail.disable" : "skills.detail.enable", { name })}
          onCheckedChange={(next) => toggle.mutate(next)}
          className="mr-3 ml-1 shrink-0"
        />
      }
    />
  );
}
