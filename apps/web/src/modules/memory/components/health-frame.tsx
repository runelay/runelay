import { Activity01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";

export function HealthFrame({ children }: { children: ReactNode }) {
  const t = useT();

  return (
    <section className="flex flex-col rounded-xl bg-muted/60 p-1 dark:bg-card">
      <h2 className="flex min-h-9 items-center gap-2 px-2.5 text-[12px] font-medium text-muted-foreground">
        <HugeiconsIcon icon={Activity01Icon} size={14} strokeWidth={1.7} aria-hidden />
        {t("memory.health.title")}
      </h2>
      <div className="rounded-lg bg-background p-1.5 shadow-xs dark:bg-muted/40">{children}</div>
    </section>
  );
}
