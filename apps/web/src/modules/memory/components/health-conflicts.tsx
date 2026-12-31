import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";

export function HealthConflicts({ total }: { total?: number }) {
  const t = useT();

  return (
    <Link
      to="/memory"
      search={{ view: "conflicts" }}
      className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-left text-[13px] outline-none transition-colors duration-200 hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset lg:min-h-9"
    >
      <span className="flex-1 font-medium">{t("memory.view.conflicts")}</span>
      {total === undefined ? (
        <span title={t("memory.health.uncounted")} className="text-muted-foreground">
          <span aria-hidden>–</span>
          <span className="sr-only">{t("memory.health.uncounted")}</span>
        </span>
      ) : (
        <span className="font-semibold text-warning tabular-nums">{total > 99 ? "99+" : total}</span>
      )}
      <HugeiconsIcon
        icon={ArrowRight01Icon}
        size={14}
        strokeWidth={1.8}
        aria-hidden
        className="text-muted-foreground"
      />
    </Link>
  );
}
