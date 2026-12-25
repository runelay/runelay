import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function SourceListSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center justify-end px-1">
        <ButtonBone label={t("teams.bulk.select")} ghost />
      </div>
      {BONE_WIDTHS.map(({ title, detail }) => (
        <div key={title} className="flex items-center gap-3 rounded-xl bg-muted/60 p-4 sm:p-5 dark:bg-card">
          <Skeleton className="size-2 rounded-full" />
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2 text-sm">
              <TextBone className={title} />
              <Skeleton className="h-5 w-12 rounded-full" />
            </div>
            <TextBone className={cn("text-xs", detail)} />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-lg sm:block" />
          <IconBone />
          <IconBone />
          <Skeleton className="h-6 w-10 rounded-full" />
        </div>
      ))}
    </SkeletonScreen>
  );
}
