import { UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type ReactNode, useId, useState } from "react";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Checkbox } from "@/components/ui/form/checkbox";
import { SearchField } from "@/components/ui/form/search-field";
import { Popover } from "@/components/ui/overlay/popover";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { ROW_SELECT } from "@/modules/secrets/constants/secret.constants";

export interface PickedApiKey {
  id: string;
  name: string | null;
}

interface ApiKeyPickerProps {
  value: PickedApiKey[];
  onToggle: (apiKey: PickedApiKey, checked: boolean) => void;
  trigger?: ReactNode;
}

const PLACEHOLDERS = [0, 1, 2, 3];

export function ApiKeyPicker({ value, onToggle, trigger }: ApiKeyPickerProps) {
  const t = useT();
  const checkboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ ...ownApiKeysQuery(query), enabled: open, placeholderData: keepPreviousData });
  const items = list.data ?? [];
  const label = (name: string | null) => name ?? t("secrets.form.unnamedKey");
  const [single] = value;
  const summary =
    value.length === 1 && single
      ? label(single.name)
      : value.length === 0
        ? t("secrets.detail.noReaders")
        : t.plural("secrets.form.agentCount", value.length);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={changeOpen}
      align="end"
      className="flex w-72 flex-col gap-1.5"
      trigger={
        trigger ?? (
          <button
            type="button"
            aria-label={`${t("secrets.form.keys")}: ${summary}`}
            data-sound="tap"
            className={ROW_SELECT}
          >
            <span className="truncate">{summary}</span>
            <HugeiconsIcon
              icon={UnfoldMoreIcon}
              size={14}
              strokeWidth={1.8}
              className="shrink-0 text-muted-foreground"
            />
          </button>
        )
      }
    >
      <SearchField value={query} onSearch={setQuery} placeholder={t("secrets.form.searchKeys")} autoFocus />
      <div
        className={cn(
          "flex max-h-64 flex-col overflow-y-auto overscroll-contain transition-opacity duration-200",
          list.isPlaceholderData && "opacity-60",
        )}
      >
        {list.isPending ? (
          <div className="flex flex-col gap-1.5" aria-busy="true">
            {PLACEHOLDERS.map((item) => (
              <Skeleton key={item} className="h-10 rounded-lg bg-muted/60" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
            {t(query ? "secrets.form.nothingFound" : "secrets.form.noKeys")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {items.map(({ id, name, start }) => (
              <li key={id}>
                <label
                  htmlFor={`${checkboxId}-${id}`}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-muted/50 sm:min-h-10"
                >
                  <Checkbox
                    id={`${checkboxId}-${id}`}
                    checked={value.some((picked) => picked.id === id)}
                    onCheckedChange={(checked) => onToggle({ id, name }, checked)}
                    label={label(name)}
                  />
                  <span className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="truncate text-[13px] font-medium">{label(name)}</span>
                    <code className="shrink-0 font-mono text-[11px] text-muted-foreground">{start}…</code>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="px-2 pb-0.5 text-[12px] text-muted-foreground tabular-nums">
        {t.plural("secrets.form.keysSelected", value.length)}
      </span>
    </Popover>
  );
}
