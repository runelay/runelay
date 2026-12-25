import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMBER_GRID } from "@/modules/teams/constants/teams.constants";

export function MemberRowsSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col rounded-xl bg-muted/60 p-1.5 dark:bg-card">
      <div className={cn(MEMBER_GRID, "hidden px-3 pt-1.5 pb-2 text-[11px] font-medium text-muted-foreground sm:grid")}>
        <span>{t("teams.members.columns.member")}</span>
        <span>{t("teams.members.columns.role")}</span>
        <span>{t("teams.members.columns.joined")}</span>
        <span className="text-right">{t("teams.members.columns.actions")}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {BONE_WIDTHS.slice(0, 5).map(({ title }) => (
          <li key={title} className={cn(MEMBER_GRID, "px-3 py-2.5")}>
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-col">
                <TextBone className={cn("text-[13px]", title)} />
                <TextBone className="w-48 text-xs" />
              </div>
            </div>
            <div className="col-start-1 flex min-w-0 items-center gap-2 pl-11 sm:contents">
              <Skeleton className="h-6 w-20 rounded-full" />
              <TextBone className="w-20 text-xs" />
            </div>
            <IconBone className="col-start-2 row-span-2 row-start-1 ml-auto sm:col-start-auto sm:row-span-1 sm:row-start-auto" />
          </li>
        ))}
      </ul>
    </SkeletonScreen>
  );
}
