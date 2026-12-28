import type { MemoryFolderView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { type ChangeEvent, type KeyboardEvent, useCallback, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { TextBone } from "@/components/ui/display/text-bone";
import { Input } from "@/components/ui/form/input";
import { translateError, useT } from "@/lib/i18n";
import { memoryFolderSearchQuery } from "@/modules/memory/api/memory-folders.api";
import { FOLDER_SEARCH_DELAY_MS, NO_FOLDER } from "@/modules/memory/constants/memory-folder.constants";
import { findFolder, visibleFolders } from "@/modules/memory/utils/memory-folders";
import { optionStep } from "@/modules/memory/utils/option-step";
import { MemoryFolderOption } from "./memory-folder-option";

interface MemoryFolderPanelProps {
  folders: MemoryFolderView[];
  selected?: string | null;
  noneLabel: string;
  onPick: (folderId: string | null) => void;
}

const showSelected = (list: HTMLDivElement | null) => {
  const option = list?.querySelector?.<HTMLElement>('[aria-selected="true"]');
  if (list && option) list.scrollTop = option.offsetTop - list.clientHeight / 2;
};

export function MemoryFolderPanel({ folders, selected, noneLabel, onPick }: MemoryFolderPanelProps) {
  const t = useT();
  const listId = useId();
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | undefined>(selected === null ? NO_FOLDER : selected);
  const [expanded, setExpanded] = useState(findFolder(folders, selected)?.parentId ?? null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancelOnUnmount = useCallback(() => () => clearTimeout(timer.current), []);
  const typed = draft.trim();
  const searching = typed !== "";
  const { data: matches, error, refetch } = useQuery(memoryFolderSearchQuery(query));
  const settled = typed === query;
  const waiting = searching && !(settled && (matches || error));
  const failed = searching && settled && !matches && error;

  const found = settled ? (matches ?? []) : [];
  const shown = searching
    ? found.flatMap(({ id }) => findFolder(folders, id) ?? [])
    : visibleFolders(folders, expanded);
  const choices = [...(searching ? [] : [NO_FOLDER]), ...shown.map(({ id }) => id)];
  const current = active && choices.includes(active) ? active : choices[0];
  const optionId = (id: string) => `${listId}-${id}`;
  const hasChildren = (id: string) => folders.some(({ parentId }) => parentId === id);
  const pick = (id: string) => onPick(id === NO_FOLDER ? null : id);

  const search = ({ target: { value } }: ChangeEvent<HTMLInputElement>) => {
    setDraft(value);
    setActive(undefined);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setQuery(value.trim()), FOLDER_SEARCH_DELAY_MS);
  };

  const navigate = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key, nativeEvent } = event;
    if (nativeEvent.isComposing) return;
    if (key === "Enter") {
      event.preventDefault();
      if (current) pick(current);
      return;
    }
    if (!draft && current && (key === "ArrowRight" || key === "ArrowLeft")) {
      const root = findFolder(folders, current)?.parentId ?? current;
      if (!hasChildren(root)) return;
      event.preventDefault();
      setExpanded(key === "ArrowRight" ? root : null);
      setActive(root);
      return;
    }
    const next = optionStep(choices, current, key);
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div ref={cancelOnUnmount} className="flex flex-col gap-1.5">
      <Input
        type="search"
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={current ? optionId(current) : undefined}
        aria-label={t("memory.folders.search")}
        placeholder={t("memory.folders.search")}
        maxLength={60}
        value={draft}
        onChange={search}
        onKeyDown={navigate}
        spellCheck={false}
        className="h-11 rounded-lg focus-visible:ring-1 focus-visible:ring-inset sm:h-9 md:text-[13px] [&::-webkit-search-cancel-button]:hidden"
      />
      <div
        ref={showSelected}
        className="relative max-h-[274px] overflow-y-auto rounded-lg sm:max-h-[264px] overscroll-contain"
      >
        <div
          id={listId}
          role="listbox"
          aria-label={t("memory.folders.field")}
          aria-busy={waiting || undefined}
          className="flex flex-col gap-0.5"
        >
          {!searching && (
            <MemoryFolderOption
              id={optionId(NO_FOLDER)}
              label={noneLabel}
              nested={false}
              active={current === NO_FOLDER}
              selected={selected === null}
              onPick={() => pick(NO_FOLDER)}
              onHover={() => setActive(NO_FOLDER)}
              onToggle={() => undefined}
            />
          )}
          {shown.map((folder) => (
            <MemoryFolderOption
              key={folder.id}
              id={optionId(folder.id)}
              label={folder.name}
              folder={folder}
              parentName={searching ? findFolder(folders, folder.parentId)?.name : undefined}
              nested={!searching && folder.parentId !== null}
              active={current === folder.id}
              selected={selected === folder.id}
              expanded={!searching && hasChildren(folder.id) ? expanded === folder.id : undefined}
              onPick={() => pick(folder.id)}
              onHover={() => setActive(folder.id)}
              onToggle={() => setExpanded(expanded === folder.id ? null : folder.id)}
            />
          ))}
        </div>
        {waiting && (
          <div aria-hidden className="flex min-h-11 items-center px-2 sm:min-h-9">
            <TextBone className="w-32 text-[13px]" />
          </div>
        )}
        {failed && (
          <div role="alert" className="flex flex-col items-center gap-2 px-3 py-4 text-center text-[13px]">
            <span className="text-muted-foreground">{translateError(failed)}</span>
            <Button type="button" size="sm" onClick={() => refetch()}>
              {t("memory.folders.access.retry")}
            </Button>
          </div>
        )}
        {searching && !waiting && !failed && shown.length === 0 && (
          <p role="status" className="px-2 py-3 text-[12px] text-muted-foreground">
            {t("memory.folders.noMatch")}
          </p>
        )}
      </div>
    </div>
  );
}
