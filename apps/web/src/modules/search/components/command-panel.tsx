import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { CommandResults } from "./command-results";

interface CommandPanelProps {
  onNavigate: () => void;
}

export function CommandPanel({ onNavigate }: CommandPanelProps) {
  const t = useT();
  const [query, setQuery] = useState("");

  return (
    <div className="flex min-h-0 flex-col">
      <label className="flex items-center gap-2.5 border-b border-border/60 px-4">
        <HugeiconsIcon icon={Search01Icon} size={17} strokeWidth={1.6} className="shrink-0 text-muted-foreground" />
        <input
          value={query}
          maxLength={300}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search.placeholder")}
          aria-label={t("search.title")}
          className="h-13 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        <kbd className="hidden rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:block">
          esc
        </kbd>
      </label>
      <div className="max-h-[min(64dvh,34rem)] scroll-pb-12 overflow-y-auto overscroll-contain p-1.5">
        <CommandResults term={query.trim()} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
