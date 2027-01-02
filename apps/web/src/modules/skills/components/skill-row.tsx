import type { MemoryFolderView, SkillListItemView } from "@runelay/shared";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { Switch } from "@/components/ui/form/switch";
import { maskName, useNamesHidden } from "@/lib/hidden-names";
import { useT } from "@/lib/i18n";
import { ContextRow } from "@/modules/memory/components/context-row";
import { ContextSelect } from "@/modules/memory/components/context-select";
import { useSkillToggle } from "@/modules/skills/hooks/use-skill-toggle";

interface SkillRowProps {
  skill: SkillListItemView;
  folder?: MemoryFolderView;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function SkillRow({ skill, folder, selected = false, onSelectedChange }: SkillRowProps) {
  const t = useT();
  const toggle = useSkillToggle(skill.slug, skill.name);
  const hidden = useNamesHidden();
  const name = hidden ? maskName(skill.name) : skill.name;

  return (
    <ContextRow
      to="/skills/$slug"
      item={skill}
      icon={PanelSkillsIcon}
      folder={folder}
      dimmed={!skill.enabled}
      selected={selected}
      onPick={onSelectedChange && (() => onSelectedChange(!selected))}
      leading={<ContextSelect name={skill.name} selected={selected} onSelectedChange={onSelectedChange} />}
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
