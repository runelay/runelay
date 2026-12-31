import { HugeiconsIcon } from "@hugeicons/react";
import type { AssistHit, KnowledgeRef } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { PanelSkillsIcon } from "@/components/layout/panel-icons";
import { RailBookIcon } from "@/components/layout/rail-icons";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LibraryIcon({ kind }: Pick<KnowledgeRef, "kind">) {
  return (
    <HugeiconsIcon
      icon={kind === "memory" ? RailBookIcon : PanelSkillsIcon}
      size={18}
      strokeWidth={1.7}
      aria-hidden
      className="mt-0.5 shrink-0 text-muted-foreground"
    />
  );
}

export function LibraryRowsSkeleton({ compact = false }: { compact?: boolean }) {
  const widths = compact ? ["w-2/5", "w-1/3"] : ["w-1/3", "w-2/5", "w-3/5", "w-1/4", "w-1/2", "w-1/5"];
  return (
    <div aria-busy="true" className="grid min-w-0 gap-1">
      {widths.map((width) => (
        <div key={width} className="flex min-w-0 items-center gap-3 px-3 py-2">
          <Skeleton className="size-5 shrink-0 rounded-md" />
          <span className="grid min-w-0 flex-1 gap-1">
            <TextBone className={cn("text-[13px]", width)} />
            <TextBone className="w-4/5 text-[12px]" />
          </span>
          {!compact && <Skeleton className="h-5 w-20 rounded-sm" />}
        </div>
      ))}
    </div>
  );
}

export function AssistMatches({ items }: { items: AssistHit[] }) {
  const t = useT();
  return (
    <ul className="grid max-h-60 min-w-0 gap-0.5 overflow-y-auto overscroll-contain">
      {items.map((hit) => {
        const version = t("knowledge.revision", { revision: hit.revision });
        const date = t(hit.confirmedAt ? "knowledge.confirmed" : "knowledge.updated", {
          date: formatDateTime(hit.confirmedAt ?? hit.updatedAt),
        });
        return (
          <li key={hit.id} className="min-w-0">
            <Link
              to={hit.kind === "memory" ? "/memory/$slug" : "/skills/$slug"}
              params={{ slug: hit.slug }}
              preload={false}
              className={cn(
                TABLE_ROW,
                "flex min-h-11 min-w-0 items-start gap-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40",
              )}
            >
              <LibraryIcon kind={hit.kind} />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground" title={hit.name}>
                    {hit.name || hit.slug}
                  </span>
                  <span className="shrink-0 text-[11px]" title={date}>
                    {version}
                  </span>
                </span>
                <span className="line-clamp-2 text-[13px] leading-5 [overflow-wrap:anywhere]">
                  {hit.snippet?.trim() || hit.description}
                </span>
                <span className="sr-only">
                  {[t(`knowledge.${hit.kind}`), hit.folder, t(`knowledge.${hit.reason}`), date]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
