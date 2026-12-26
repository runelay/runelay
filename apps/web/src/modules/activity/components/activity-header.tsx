import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ACTIVITY_GRID } from "@/modules/activity/constants/activity-grid.constants";
import type { ActivityLayout } from "@/modules/activity/types/activity.types";

interface ActivityHeaderProps {
  layout: ActivityLayout;
}

export function ActivityHeader({ layout }: ActivityHeaderProps) {
  const t = useT();
  const ofCalls = layout === "calls";

  return (
    <div
      aria-hidden
      className={cn(
        ACTIVITY_GRID[layout],
        "hidden min-h-8 px-4 text-[12px] font-medium text-muted-foreground @3xl:grid",
      )}
    >
      <span className="col-span-2">{t("activity.list.columns.call")}</span>
      <span>{t(ofCalls ? "activity.list.columns.agent" : "activity.list.columns.origin")}</span>
      {ofCalls && <span>{t("activity.list.columns.member")}</span>}
      <span className="text-right">{t("activity.list.columns.duration")}</span>
      <span className="text-right">{t("activity.list.columns.date")}</span>
    </div>
  );
}
