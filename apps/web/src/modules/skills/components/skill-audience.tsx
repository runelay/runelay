import type { MemoryFolderView, Visibility } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { skillReachKey } from "@/modules/skills/utils/skill-reach";
import { VisibilityControl } from "@/modules/teams/components/visibility-control";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";

interface SkillAudienceProps {
  value: Visibility;
  folder?: MemoryFolderView;
  onChange: (value: Visibility) => void;
}

export function SkillAudience({ value, folder, onChange }: SkillAudienceProps) {
  const t = useT();
  const canPrivatize = useCanPrivatize("skills");
  const locked = value === "shared" && !canPrivatize;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
      <VisibilityControl value={value} onChange={onChange} className="self-start" />
      <p role="status" className={cn("text-xs text-pretty", locked ? "text-foreground" : "text-muted-foreground")}>
        {t(skillReachKey(value, canPrivatize, Boolean(folder?.roleIds)), { folder: folder?.name ?? "" })}
      </p>
    </div>
  );
}
