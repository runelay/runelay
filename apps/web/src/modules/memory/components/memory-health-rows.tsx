import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MaskedName } from "@/components/ui/display/masked-name";
import { formatCompactDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { Notice } from "@/modules/knowledge/notice";
import { HEALTH_DAYS } from "@/modules/memory/constants/memory.constants";
import { useMemoryHealth } from "@/modules/memory/hooks/use-memory-health";
import { HealthConflicts } from "./health-conflicts";
import { HealthGroup } from "./health-group";
import { HealthLinkItem } from "./health-link-item";
import { MemoryHealthRowsSkeleton } from "./memory-health-rows-skeleton";

export function MemoryHealthRows() {
  const t = useT();
  const { health, total, showConflicts, pending, clear } = useMemoryHealth();

  if (pending) return <MemoryHealthRowsSkeleton />;

  const { stale = [], brokenLinks = [], isolated = [], staleDays = HEALTH_DAYS } = health.data ?? {};

  return (
    <div className="flex flex-col">
      {showConflicts && <HealthConflicts total={total} />}
      {!health.data && (
        <div className="p-2">
          <Notice query={health} />
        </div>
      )}
      {brokenLinks.length > 0 && (
        <HealthGroup label={t("memory.health.brokenLinks")} count={brokenLinks.length} tone="destructive">
          {brokenLinks.map((link) => (
            <HealthLinkItem
              key={`${link.from}:${link.to}`}
              slug={link.from}
              name={link.from}
              meta={<MaskedName value={`[[${link.to}]]`} className="max-w-full" />}
            />
          ))}
        </HealthGroup>
      )}
      {stale.length > 0 && (
        <HealthGroup label={t("memory.health.stale", { days: staleDays })} count={stale.length} tone="warning">
          {stale.map((memory) => (
            <HealthLinkItem
              key={memory.slug}
              slug={memory.slug}
              name={memory.name}
              meta={formatCompactDate(memory.updatedAt)}
            />
          ))}
        </HealthGroup>
      )}
      {isolated.length > 0 && (
        <HealthGroup label={t("memory.health.isolated")} count={isolated.length}>
          {isolated.map((memory) => (
            <HealthLinkItem key={memory.slug} slug={memory.slug} name={memory.name} />
          ))}
        </HealthGroup>
      )}
      {clear && (
        <p className="flex min-h-9 items-start gap-2 px-2 py-2 text-[12px] text-pretty text-muted-foreground">
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            size={14}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0 text-success"
            aria-hidden
          />
          {t("memory.health.allClear")}
        </p>
      )}
    </div>
  );
}
