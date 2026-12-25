import { ButtonBone } from "@/components/ui/display/button-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ReconnectSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader title={t("reconnect.queue.title")} description={t("reconnect.queue.description")} />
      <div className="flex items-center gap-3 text-xs">
        <Skeleton className="h-1.5 flex-1 rounded-full" />
        <TextBone className="w-16" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonBone label={t("reconnect.queue.connectAll")} className="px-3.5" />
          <ButtonBone label={t("reconnect.queue.skip")} ghost className="px-3.5" />
        </div>
        <ul className="flex flex-col gap-2">
          {BONE_WIDTHS.slice(0, 4).map(({ title }) => (
            <li key={title} className="flex items-center gap-3 rounded-xl bg-muted/60 px-4 py-3 dark:bg-card">
              <Skeleton className="size-9 rounded-lg" />
              <div className="flex min-w-0 flex-1 flex-col">
                <TextBone className={cn("text-sm", title)} />
                <TextBone className="w-24 text-xs" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </SkeletonScreen>
  );
}
