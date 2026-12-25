import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TILES = [
  { label: "activity.stats.calls", caption: "w-24" },
  { label: "activity.stats.errors", caption: "w-28" },
  { label: "activity.stats.latency", caption: "w-20" },
  { label: "activity.stats.agents", caption: "w-28" },
] as const;

const KEY_TILES = [
  { label: "activity.stats.calls", caption: "w-16" },
  { label: "activity.stats.errors", caption: "w-20" },
  { label: "activity.key.last", caption: "w-28" },
] as const;

export function ActivityStatsSkeleton({ ofKey }: { ofKey: boolean }) {
  const t = useT();

  return (
    <div className={cn("grid grid-cols-2 gap-2", ofKey ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
      {(ofKey ? KEY_TILES : TILES).map(({ label, caption }) => (
        <div
          key={label}
          className={cn(
            "flex flex-col gap-2 rounded-xl bg-muted/60 p-3.5 dark:bg-card",
            label === "activity.key.last" && "col-span-2 lg:col-span-1",
          )}
        >
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
            <Skeleton className="size-3.5 rounded-sm" />
            {t(label)}
          </span>
          <TextBone className="w-16 text-2xl" />
          <TextBone className={cn("text-[12px]", caption)} />
        </div>
      ))}
    </div>
  );
}
