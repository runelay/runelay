import { Alert02Icon, Login03Icon, PauseIcon, Wrench01Icon } from "@hugeicons/core-free-icons";
import type { SourceView, ToolAccess } from "@runelay/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { EmptyState } from "@/components/ui/display/empty-state";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { SearchField } from "@/components/ui/form/search-field";
import { translateError, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { type SourceToolsFilter, sourceToolsQuery } from "@/modules/sources/api/sources.api";
import { NO_TOOLS_COPY } from "@/modules/sources/constants/source.constants";
import { toolListState } from "@/modules/sources/utils/tool-list-state";
import { SourceToolRow } from "./source-tool-row";
import { SourceToolRowsSkeleton } from "./source-tool-rows-skeleton";

const ACCESS_OPTIONS = ["all", "read", "write"] as const satisfies readonly ("all" | ToolAccess)[];

interface SourceToolsProps {
  source: SourceView;
  filter: SourceToolsFilter;
  onFilterChange: (next: SourceToolsFilter) => void;
}

export function SourceTools({ source, filter, onFilterChange }: SourceToolsProps) {
  const t = useT();
  const needsLogin = source.status === "needs_auth";
  const { data, error, isPending, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...sourceToolsQuery(source.name, filter),
      enabled: source.enabled && !needsLogin,
      placeholderData: keepPreviousData,
    });

  if (!source.enabled || needsLogin) {
    return (
      <EmptyState
        icon={source.enabled ? Login03Icon : PauseIcon}
        title={t(source.enabled ? "sources.toolList.loginTitle" : "sources.toolList.pausedTitle")}
        description={t(source.enabled ? "sources.toolList.loginDescription" : "sources.toolList.pausedDescription")}
      />
    );
  }

  const tools = data?.pages.flatMap((page) => page.items) ?? [];
  const counts = data?.pages[0]?.counts;
  const state = toolListState({ failed: Boolean(error) && !data, count: tools.length, filter });
  const noTools = NO_TOOLS_COPY[source.config.kind === "openapi" ? "spec" : "server"];
  const filterable = isPending || state === "listed" || state === "filtered";

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{t("sources.toolList.title")}</h2>
      <div
        className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", !filterable && "hidden")}
      >
        <SegmentedControl
          label={t("sources.toolList.title")}
          value={filter.access ?? "all"}
          onChange={(next) => onFilterChange({ ...filter, access: next === "all" ? undefined : next })}
          options={ACCESS_OPTIONS.map((value) => ({
            value,
            label: t(`sources.toolList.${value}`),
            trailing: (isPending || counts) && (
              <span className={cn("text-muted-foreground tabular-nums", !counts && "invisible")}>
                {counts?.[value] ?? 0}
              </span>
            ),
          }))}
        />
        <SearchField
          value={filter.query ?? ""}
          placeholder={t("sources.toolList.search")}
          onSearch={(query) => onFilterChange({ ...filter, query: query || undefined })}
          className="sm:max-w-64"
        />
      </div>

      {isPending ? (
        <SourceToolRowsSkeleton />
      ) : state === "failed" ? (
        <EmptyState
          icon={Alert02Icon}
          title={t("sources.toolList.failedTitle")}
          description={source.status === "error" ? t("sources.toolList.failedDescription") : translateError(error)}
        />
      ) : state === "none" ? (
        <EmptyState icon={Wrench01Icon} title={t(noTools.title)} description={t(noTools.description)} />
      ) : state === "filtered" ? (
        <EmptyState
          icon={Wrench01Icon}
          title={t("sources.toolList.emptyTitle")}
          description={t("sources.toolList.emptyDescription")}
        />
      ) : (
        <ul
          className={cn(
            "-mx-3 flex flex-col gap-0.5 transition-opacity duration-200",
            isPlaceholderData && "opacity-60",
          )}
        >
          {tools.map((tool) => (
            <SourceToolRow key={tool.name} tool={tool} />
          ))}
        </ul>
      )}
      <LoadMoreSentinel active={hasNextPage} busy={isFetchingNextPage} onReach={() => fetchNextPage()} />
    </section>
  );
}
