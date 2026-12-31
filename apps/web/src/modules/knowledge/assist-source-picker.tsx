import { ArrowDown01Icon, Cancel01Icon, PlugSocketIcon, Search01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SourceView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useCallback, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { TextBone } from "@/components/ui/display/text-bone";
import { Input } from "@/components/ui/form/input";
import { SELECT_TRIGGER } from "@/components/ui/form/select";
import { Popover } from "@/components/ui/overlay/popover";
import { translateError, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { optionStep } from "@/modules/memory/utils/option-step";
import { sourceSearchQuery } from "@/modules/sources/api/sources.api";

export type AssistSource = Pick<SourceView, "name" | "icon">;
interface PickerProps {
  selected: AssistSource | null;
  onPick: (source: AssistSource | null) => void;
}

function SourceIcon({ source }: { source: AssistSource | null }) {
  return source ? (
    <ConnectorIcon name={source.name} icon={source.icon} size="sm" />
  ) : (
    <GlassTile icon={PlugSocketIcon} color="gray" size="sm" />
  );
}

function SourceOptions({ selected, onPick }: PickerProps) {
  const t = useT();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | undefined>(selected?.name);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancelOnUnmount = useCallback(() => () => clearTimeout(timer.current), []);
  const { data, error, isPending, refetch } = useQuery(sourceSearchQuery(query));
  const stale = draft.trim() !== query;
  const waiting = stale || isPending;
  const matches = waiting || error ? [] : (data ?? []);
  const options = draft.trim() ? matches : [null, ...matches];
  const names = options.map((item) => item?.name ?? "");
  const current = active !== undefined && names.includes(active) ? active : names[0];
  const optionId = (name: string) => `${listId}-${encodeURIComponent(name)}`;
  const search = (value: string) => {
    setDraft(value);
    setActive(undefined);
    clearTimeout(timer.current);
    if (!value.trim()) setQuery("");
    else timer.current = setTimeout(() => setQuery(value.trim()), 240);
  };
  const navigate = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (current !== undefined && !waiting) onPick(options[names.indexOf(current)] ?? null);
      return;
    }
    const next = optionStep(names, current, event.key);
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };
  return (
    <div ref={cancelOnUnmount} className={`${SENSITIVE_CLASS} flex min-w-0 flex-col gap-1.5`}>
      <div className="relative flex items-center">
        <HugeiconsIcon
          icon={Search01Icon}
          size={16}
          aria-hidden
          className="pointer-events-none absolute left-3 text-muted-foreground"
        />
        <Input
          ref={input}
          role="combobox"
          aria-expanded
          aria-autocomplete="list"
          aria-controls={listId}
          aria-activedescendant={current !== undefined ? optionId(current) : undefined}
          aria-label={t("overview.header.searchSource")}
          placeholder={t("overview.header.searchSource")}
          maxLength={120}
          spellCheck={false}
          value={draft}
          onChange={(event) => search(event.target.value)}
          onKeyDown={navigate}
          className="h-11 rounded-lg pl-9 pr-11 focus-visible:ring-1 focus-visible:ring-inset sm:h-9 md:text-[13px]"
        />
        {draft && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("memory.page.clearSearch")}
            className="absolute right-0 size-11 sm:size-9"
            onClick={() => {
              search("");
              input.current?.focus();
            }}
          >
            <HugeiconsIcon icon={Cancel01Icon} aria-hidden />
          </Button>
        )}
      </div>
      <div
        role="listbox"
        id={listId}
        aria-label={t("knowledge.source")}
        aria-busy={waiting}
        className="flex max-h-64 flex-col gap-0.5 overflow-y-auto overscroll-contain"
      >
        {options.map((item) => {
          const name = item?.name ?? "";
          const checked = name === (selected?.name ?? "");
          return (
            <button
              type="button"
              key={name}
              id={optionId(name)}
              role="option"
              aria-selected={checked}
              tabIndex={-1}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors duration-150 motion-reduce:transition-none sm:min-h-9",
                current === name && "bg-foreground/[0.06]",
              )}
              onPointerMove={() => setActive(name)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(item)}
            >
              <SourceIcon source={item} />
              <span className="min-w-0 flex-1 truncate">{item?.name ?? t("knowledge.anySource")}</span>
              {checked && <HugeiconsIcon icon={Tick02Icon} size={16} aria-hidden className="shrink-0" />}
            </button>
          );
        })}
      </div>
      {waiting ? (
        <div role="status" className="px-2 py-3">
          <span className="sr-only">{t("overview.header.loadingSources")}</span>
          <TextBone className="w-32 text-[13px]" />
        </div>
      ) : error ? (
        <div role="alert" className="grid gap-1 p-2 text-[13px]">
          {translateError(error)}
          <Button type="button" variant="ghost" size="sm" onClick={() => void refetch()}>
            {t("activity.filters.retry")}
          </Button>
        </div>
      ) : (
        matches.length === 0 && (
          <p role="status" className="px-2 py-3 text-center text-[13px] text-muted-foreground">
            {t("overview.header.noSources")}
          </p>
        )
      )}
    </div>
  );
}

export function AssistSourcePicker({ selected, onPick }: PickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      modal
      fitViewport
      className="w-72"
      trigger={
        <button type="button" data-sound="tap" className={`group ${SELECT_TRIGGER.field}`}>
          <SourceIcon source={selected} />
          <span className="min-w-0 flex-1 truncate">{selected?.name ?? t("knowledge.anySource")}</span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            aria-hidden
            className="shrink-0 motion-safe:transition-transform motion-safe:duration-200 group-aria-expanded:rotate-180"
          />
        </button>
      }
    >
      <SourceOptions
        selected={selected}
        onPick={(item) => {
          setOpen(false);
          if (item?.name !== selected?.name) onPick(item ? { name: item.name, icon: item.icon } : null);
        }}
      />
    </Popover>
  );
}
