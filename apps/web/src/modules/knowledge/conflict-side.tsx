import { ArrowUpRight01Icon, Robot01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeConflictSide } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MaskedName } from "@/components/ui/display/masked-name";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { formatDate, formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderChip } from "@/modules/memory/components/memory-folder-chip";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { ConflictNumber } from "./conflict-number";

interface ConflictSideProps {
  side: KnowledgeConflictSide;
  number: 1 | 2;
}

export function ConflictSide({ side, number }: ConflictSideProps) {
  const t = useT();
  const folder = findFolder(useQuery(memoryFoldersQuery).data, side.folderId);
  const known = side.editedByAgent || side.editorName;
  const origin = t(side.editedByAgent ? "knowledge.agentOrigin" : "knowledge.human");
  const open = t("knowledge.openMemory");
  return (
    <header className="flex min-w-0 items-start gap-2.5 p-3">
      <ConflictNumber value={number} />
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 className="flex min-w-0 text-[13px] leading-5 font-semibold">
          <MaskedName value={side.name || side.slug} />
        </h2>
        <p className="flex h-5 min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {folder ? <MemoryFolderChip folder={folder} /> : <span>{t("knowledge.noFolder")}</span>}
          {known && (
            <span className="flex min-w-0 items-center gap-1" title={origin}>
              <HugeiconsIcon
                icon={side.editedByAgent ? Robot01Icon : UserIcon}
                size={13}
                strokeWidth={1.8}
                className="shrink-0"
                aria-label={origin}
              />
              <span className="truncate">{side.editorName ?? origin}</span>
            </span>
          )}
          <time className="shrink-0 whitespace-nowrap" dateTime={side.updatedAt} title={formatDateTime(side.updatedAt)}>
            {formatDate(side.updatedAt)}
          </time>
        </p>
      </div>
      <Tooltip content={open} hideArrow>
        <Link
          to="/memory/$slug"
          params={{ slug: side.slug }}
          preload={false}
          aria-label={`${open}: ${side.name || side.slug}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 max-sm:-mt-2 max-sm:-mr-2 sm:-mt-1 sm:size-7"
        >
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={1.7} aria-hidden />
        </Link>
      </Tooltip>
    </header>
  );
}
