import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeConflict } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/action/button";
import { TABLE_ROW } from "@/components/ui/data/table-surface";
import { MaskedName } from "@/components/ui/display/masked-name";
import { formatDateTime, formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { ConflictBadge } from "./conflict-badge";
import { conflictKind } from "./conflict-kind";
import { pairId, rememberPair, returnToPair } from "./conflict-return";
import type { ConflictSearch } from "./conflict-search";
import { actorOf } from "./event-line";
import { useDismissConflict } from "./use-dismiss-conflict";

interface ConflictRowProps {
  conflict: KnowledgeConflict;
  search?: ConflictSearch;
}

export function ConflictRow({ conflict, search = {} }: ConflictRowProps) {
  const t = useT();
  const folders = useQuery(memoryFoldersQuery).data;
  const dismiss = useDismissConflict(conflict);
  const { item, other, reason, canDismiss } = conflict;
  const { icon, ink } = conflictKind(reason);
  const ids = { itemId: item.id, otherId: other.id };
  const latest = item.updatedAt > other.updatedAt ? item : other;
  const sameName = item.name === other.name;
  return (
    <div className={cn(TABLE_ROW, "group flex items-start gap-3")}>
      <HugeiconsIcon icon={icon} size={16} strokeWidth={1.9} aria-hidden className={cn("mt-0.5 shrink-0", ink)} />
      <div className="grid min-w-0 flex-1 gap-1">
        <Link
          to="/memory/conflicts/$itemId/$otherId"
          params={ids}
          search={search}
          preload={false}
          data-pair={pairId(ids)}
          ref={returnToPair(pairId(ids))}
          onClick={() => rememberPair(ids)}
          className="flex min-w-0 text-[13px] font-medium text-foreground outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring/40 focus-visible:after:ring-inset max-sm:flex-col sm:items-baseline sm:gap-x-2"
        >
          {[item, other].map((side, index) => (
            <span
              key={side.id}
              className={cn(
                "flex min-w-0 items-baseline gap-1.5",
                index === 1 && "sm:before:text-muted-foreground sm:before:content-['·']",
              )}
            >
              <MaskedName value={side.name || side.slug} />
              {sameName && (
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                  {formatDateTime(side.updatedAt)}
                </span>
              )}
            </span>
          ))}
        </Link>
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <ConflictBadge reason={reason} />
          <span className="min-w-0 truncate">
            {findFolder(folders, latest.folderId)?.name ?? t("knowledge.noFolder")}
          </span>
          <span className="min-w-0 truncate" title={formatDateTime(latest.updatedAt)}>
            {t("knowledge.editedWhen", {
              who: actorOf(latest.editorName, latest.editedByAgent, t),
              when: formatRelative(latest.updatedAt),
            })}
          </span>
        </p>
      </div>
      {canDismiss && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="relative z-10 self-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:size-11 max-sm:px-0! [@media(hover:none)]:opacity-100"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate()}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.8} aria-hidden />
          <span className="max-sm:sr-only">{t("knowledge.dismissPair")}</span>
        </Button>
      )}
    </div>
  );
}
