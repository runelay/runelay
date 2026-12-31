import { Skeleton } from "@/components/ui/display/skeleton";
import { useT } from "@/lib/i18n";
import { MemoryHealthRowsSkeleton } from "./memory-health-rows-skeleton";

export function MemoryHealthSkeleton() {
  const t = useT();

  return (
    <section data-memory-health className="flex flex-col gap-2 rounded-xl bg-muted/60 p-1 dark:bg-card">
      <header className="flex min-h-9 items-center gap-2 px-2.5 text-[12px] font-medium text-muted-foreground">
        <Skeleton className="size-3.5 rounded-sm" />
        <h2 className="flex-1">{t("memory.health.title")}</h2>
      </header>
      <div className="flex flex-col rounded-lg bg-background p-1.5 shadow-xs dark:bg-muted/40">
        <MemoryHealthRowsSkeleton />
      </div>
    </section>
  );
}
