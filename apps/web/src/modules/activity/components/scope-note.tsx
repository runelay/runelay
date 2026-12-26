import { ViewIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useT } from "@/lib/i18n";
import type { ScopeArea } from "@/modules/activity/types/activity.types";

interface ScopeNoteProps {
  area: ScopeArea;
  canSeeMembers: boolean;
}

export function ScopeNote({ area, canSeeMembers }: ScopeNoteProps) {
  const t = useT();

  return (
    <p className="-mt-3 flex items-start gap-1.5 text-[12px] text-pretty text-muted-foreground">
      <HugeiconsIcon icon={ViewIcon} size={14} strokeWidth={1.6} className="mt-0.5 shrink-0" aria-hidden />
      {t(`activity.scope.${area}.${canSeeMembers ? "team" : "personal"}`)}
    </p>
  );
}
