import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import type { KnowledgeConflict } from "@runelay/shared";
import { TABLE_HEAD } from "@/components/ui/data/table-surface";
import { EmptyState } from "@/components/ui/display/empty-state";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { MemorySearch } from "@/modules/memory/components/memory-search";
import { CONFLICT_KINDS } from "./conflict-kind";
import { ConflictRow } from "./conflict-row";
import { CONFLICT_REASON_VALUES, conflictFilters, type ConflictSearch } from "./conflict-search";
import { FilterGroup } from "./filter-group";
import { FilterPopover } from "./filter-popover";
import { useKnowledgePages } from "./knowledge-pages";
import { LibraryRowsSkeleton } from "./library-rows";
import { Notice } from "./notice";
import { onPairKeys } from "./pair-keys";
import { RecordList } from "./records";

const KEEP_FOR = 300_000;

interface ConflictsProps {
  search: ConflictSearch;
  onChange: (fields: Partial<ConflictSearch>) => void;
}

export function Conflicts({ search, onChange }: ConflictsProps) {
  const t = useT();
  const { query: words, reason, folder } = search;
  const query = useKnowledgePages<KnowledgeConflict>("/knowledge/conflicts", conflictFilters(search), KEEP_FOR);
  const total = query.data?.pages[0]?.total ?? 0;
  const empty = !query.data?.pages.some((page) => page.items.length);
  const filtered = Boolean(words || reason || folder);
  return (
    <div className={`${SENSITIVE_CLASS} flex min-w-0 flex-col gap-2 lg:gap-4`}>
      <div data-mobile-filters className="flex min-w-0 items-center gap-2">
        <MemorySearch
          className="min-w-0 flex-1"
          value={words ?? ""}
          placeholder={t("knowledge.searchConflicts")}
          maxLength={200}
          onSearch={(next) => onChange({ query: next || undefined })}
        />
        <FilterPopover active={Boolean(reason)} onClear={() => onChange({ reason: undefined })}>
          <FilterGroup
            label={t("knowledge.conflictType")}
            value={reason}
            options={CONFLICT_REASON_VALUES.map((value) => ({
              value,
              icon: CONFLICT_KINDS[value].icon,
              ink: CONFLICT_KINDS[value].ink,
              label: t(CONFLICT_KINDS[value].label),
            }))}
            onChange={(next) => onChange({ reason: next })}
          />
        </FilterPopover>
      </div>
      {query.isPending ? (
        <LibraryRowsSkeleton />
      ) : query.isError && !query.isFetchNextPageError ? (
        <Notice query={query} />
      ) : empty ? (
        <EmptyState
          icon={CheckmarkCircle02Icon}
          title={t(filtered ? "knowledge.noConflictMatches" : "knowledge.noConflicts")}
          description={t(filtered ? "knowledge.changeConflictFilters" : "knowledge.waitConflict")}
        />
      ) : (
        <div
          ref={(node) => {
            if (!node) return;
            return onPairKeys({ j: 1, k: -1, ArrowDown: 1, ArrowUp: -1 }, (step) => {
              const links = [...node.querySelectorAll<HTMLElement>("[data-pair]")];
              const at = links.indexOf(document.activeElement as HTMLElement);
              links[Math.min(links.length - 1, Math.max(0, at + step))]?.focus();
            })(node);
          }}
        >
          <RecordList
            query={query}
            flush
            head={
              <h2 className={TABLE_HEAD}>
                {t(total === 1 ? "knowledge.conflictOne" : "knowledge.conflictTotal", { count: total })}
              </h2>
            }
            identify={(row) => row.item.id + row.other.id}
          >
            {(row) => <ConflictRow conflict={row} search={search} />}
          </RecordList>
        </div>
      )}
    </div>
  );
}
