import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";

const LINES = ["w-4/5", "w-3/5", "w-11/12", "w-2/5", "w-3/4", "w-1/2"];

export function ConflictPairSkeleton() {
  const t = useT();
  return (
    <SkeletonScreen className="flex min-w-0 flex-col gap-3 lg:gap-4">
      <PageHeader title={t("knowledge.conflicts")} description={<TextBone className="w-64" />} />
      <div className="rounded-xl bg-muted/60 p-1 dark:bg-card">
        <div className="grid sm:grid-cols-2">
          {[1, 2].map((side) => (
            <div key={side} className="flex gap-2.5 p-3">
              <Skeleton className="size-5 rounded-sm" />
              <div className="grid flex-1 gap-1">
                <TextBone className="w-2/5 text-[13px]" />
                <TextBone className="w-3/5 text-xs" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-1 rounded-lg bg-background p-3 shadow-xs dark:bg-muted/40">
          {LINES.map((width) => (
            <TextBone key={width} className={`text-[13px] ${width}`} />
          ))}
        </div>
      </div>
    </SkeletonScreen>
  );
}
