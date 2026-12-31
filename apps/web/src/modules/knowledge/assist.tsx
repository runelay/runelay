import { ArrowDown01Icon, ArrowRight02Icon, FilterHorizontalIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AssistResponse } from "@runelay/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { TextBone } from "@/components/ui/display/text-bone";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { SELECT_TRIGGER } from "@/components/ui/form/select";
import { Popover } from "@/components/ui/overlay/popover";
import { Tooltip } from "@/components/ui/overlay/tooltip";
import { api } from "@/lib/api-client";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { memoriesQuery } from "@/modules/memory/api/memories.api";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { MemoryFolderIcon } from "@/modules/memory/components/memory-folder-icon";
import { MemoryFolderPicker } from "@/modules/memory/components/memory-folder-picker";
import { findFolder } from "@/modules/memory/utils/memory-folders";
import { questionDestination } from "@/modules/memory/utils/question-search";
import { type AssistSource, AssistSourcePicker } from "./assist-source-picker";
import { AssistMatches, LibraryRowsSkeleton } from "./library-rows";

export function Assist() {
  const t = useT();
  const client = useQueryClient();
  const [intent, setIntent] = useState("");
  const [scope, setScope] = useState(false);
  const [folder, setFolder] = useState<string | null>(null);
  const [source, setSource] = useState<AssistSource | null>(null);
  const folders = useQuery({ ...memoryFoldersQuery, enabled: scope });
  const search = useMutation({
    mutationFn: () =>
      api.post<AssistResponse>("/context/assist", {
        intent: intent.trim(),
        folder: folder || undefined,
        sources: source ? [source.name] : undefined,
        limit: 5,
        maxChars: 4000,
      }),
    gcTime: 0,
  });
  const result = search.data;
  const reset = () => search.reset();
  const reduced = useReducedMotion();
  const filtered = Boolean(folder || source);
  const filterLabel = t(filtered ? "activity.filters.applied" : "activity.filters.title");
  const destination = questionDestination(intent, folder);
  const selectedFolder = findFolder(folders.data, folder);
  const filters = (
    <fieldset disabled={search.isPending} className={`${SENSITIVE_CLASS} grid min-w-0 gap-3`}>
      <Field as="div" label={t("memory.folders.field")} className="min-w-0">
        <MemoryFolderPicker
          align="end"
          trigger={
            <button type="button" data-sound="tap" className={`group ${SELECT_TRIGGER.field}`}>
              <MemoryFolderIcon color={selectedFolder?.color} image={selectedFolder?.image} />
              <span className="min-w-0 flex-1 truncate">{selectedFolder?.name ?? t("knowledge.anyFolder")}</span>
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                size={14}
                strokeWidth={1.8}
                aria-hidden
                className="shrink-0 motion-safe:transition-transform motion-safe:duration-200 group-aria-expanded:rotate-180"
              />
            </button>
          }
          folders={folders.data ?? []}
          value={folder}
          noneLabel={t("knowledge.anyFolder")}
          onChange={(v) => {
            setFolder(v);
            reset();
          }}
        />
      </Field>
      <Field as="div" label={t("knowledge.source")} className="min-w-0">
        <AssistSourcePicker
          selected={source}
          onPick={(item) => {
            setSource(item);
            reset();
          }}
        />
      </Field>
      {folders.error && <p role="alert">{translateError(folders.error)}</p>}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="min-h-11 justify-self-end sm:min-h-8"
        disabled={!filtered}
        onClick={() => {
          setFolder(null);
          setSource(null);
          reset();
        }}
      >
        {t("activity.filters.clear")}
      </Button>
    </fieldset>
  );
  const results = (
    <div className="grid min-w-0 gap-2 pt-3">
      {search.isPending && (
        <div className="grid min-w-0 gap-2">
          <TextBone className="w-36" />
          <LibraryRowsSkeleton compact />
        </div>
      )}
      {search.error && <p role="alert">{translateError(search.error)}</p>}
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className={result.status === "matched" ? "font-semibold" : "font-medium text-muted-foreground"}>
            {t(`knowledge.${result.status}`)}
            {result.items.length > 1 && (
              <span className="ml-2 text-xs font-normal tabular-nums text-muted-foreground">{result.items.length}</span>
            )}
          </h2>
          {result.status === "matched" && (
            <Link
              {...destination}
              preload={false}
              onClick={() => {
                const { queryKey } = memoriesQuery({
                  query: destination.state.memoryQuestion,
                  folder: destination.search.folder,
                });
                client.removeQueries({ queryKey, exact: true, type: "inactive" });
              }}
              className="inline-flex min-h-11 items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
            >
              {t("overview.header.viewMemories")}
              <HugeiconsIcon icon={ArrowRight02Icon} size={15} strokeWidth={1.8} aria-hidden />
            </Link>
          )}
        </div>
      )}
      {result?.status === "ambiguous" && (
        <Link
          to="/memory"
          search={{ view: "conflicts" }}
          className="inline-flex min-h-11 w-fit items-center rounded-sm font-medium outline-none transition-colors duration-200 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
        >
          {t("knowledge.seeConflicts")}
        </Link>
      )}
      {result && result.items.length > 0 && <AssistMatches items={result.items} />}
    </div>
  );
  return (
    <div className={`${SENSITIVE_CLASS} grid min-w-0 text-[13px]`}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (intent.trim() && !search.isPending) search.mutate();
        }}
      >
        <div className="flex items-center gap-2 rounded-xl bg-muted/70 py-1.5 pr-1.5 pl-4 transition-shadow focus-within:ring-2 focus-within:ring-ring/30">
          <HugeiconsIcon
            icon={Search01Icon}
            size={19}
            strokeWidth={1.8}
            aria-hidden
            className="shrink-0 text-muted-foreground"
          />
          <Input
            required
            maxLength={1000}
            aria-label={t("overview.header.ask")}
            placeholder={t("overview.header.ask")}
            value={intent}
            onChange={(e) => {
              setIntent(e.target.value);
              reset();
            }}
            disabled={search.isPending}
            className="h-10 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none hover:bg-transparent focus-visible:ring-0 md:text-[15px] dark:bg-transparent dark:hover:bg-transparent"
          />
          <Popover
            open={scope}
            onOpenChange={setScope}
            align="end"
            fitViewport
            className="w-80 p-3"
            trigger={
              <Tooltip content={t("knowledge.scope")} when={() => !scope}>
                <Button
                  type="button"
                  size="icon"
                  variant={filtered ? "glass" : "ghost"}
                  disabled={search.isPending}
                  className="relative size-11 text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-9"
                  aria-label={filterLabel}
                >
                  <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={1.8} aria-hidden />
                  {filtered && (
                    <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" aria-hidden />
                  )}
                </Button>
              </Tooltip>
            }
          >
            {filters}
          </Popover>
          <Button
            type="submit"
            size="icon"
            className="size-11 motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-9"
            aria-label={t("knowledge.askAction")}
            loading={search.isPending}
            disabled={!intent.trim()}
          >
            <HugeiconsIcon icon={ArrowRight02Icon} strokeWidth={2} aria-hidden />
          </Button>
        </div>
      </form>
      <div aria-live="polite" className="min-w-0">
        <AnimatePresence initial={false}>
          {(result || search.error || search.isPending) && (
            <m.div
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={
                reduced ? { duration: 0 } : { height: { ...UI_SPRING, bounce: 0 }, opacity: { duration: 0.14 } }
              }
              className="overflow-clip"
            >
              {results}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
