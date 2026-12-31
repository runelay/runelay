import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { cn } from "@/lib/utils";
import { Input } from "./input";

const MAX_UNANSWERED = 8;

interface SearchFieldProps {
  value: string;
  onSearch: (value: string) => void;
  onDraft?: (value: string) => void;
  placeholder: string;
  label?: string;
  clearLabel?: string;
  delay?: number;
  maxLength?: number;
  className?: string;
  autoFocus?: boolean;
}

export function SearchField({
  value,
  onSearch,
  onDraft,
  placeholder,
  label = placeholder,
  clearLabel,
  delay = 280,
  maxLength,
  className,
  autoFocus,
}: SearchFieldProps) {
  const [draft, setDraft] = useState(value);
  const [current, setCurrent] = useState(value);
  const [sent, setSent] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const live = useRef<Pick<SearchFieldProps, "value" | "onSearch"> & { revision: number }>(null);

  if (value !== current) {
    const echo = sent.indexOf(value);
    setCurrent(value);
    setSent(echo < 0 ? [] : sent.slice(echo + 1));
    if (echo < 0) {
      setRevision(revision + 1);
      setDraft(value);
    }
  }

  const track = () => {
    live.current = { value, onSearch, revision };
    return () => {
      live.current = null;
    };
  };

  const change = (next: string) => {
    setDraft(next);
    onDraft?.(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const latest = live.current;
      if (latest?.revision !== revision) return;
      const query = next.trim();
      setSent((previous) =>
        query === (previous.at(-1) ?? latest.value) ? previous : [...previous, query].slice(-MAX_UNANSWERED),
      );
      latest.onSearch(query);
    }, delay);
  };

  return (
    <div ref={track} className={cn("relative w-full", className)}>
      {clearLabel && draft ? (
        <div className="absolute top-1/2 left-0 -translate-y-1/2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={clearLabel}
            onClick={() => {
              change("");
              input.current?.focus();
            }}
          >
            <HugeiconsIcon icon={Cancel01Icon} aria-hidden size={16} />
          </Button>
        </div>
      ) : (
        <HugeiconsIcon
          icon={Search01Icon}
          size={16}
          strokeWidth={1.6}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        />
      )}
      <Input
        ref={input}
        type="search"
        maxLength={maxLength}
        value={draft}
        onChange={(event) => change(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        className={cn("h-11 pl-9 sm:h-9 [&::-webkit-search-cancel-button]:hidden", clearLabel && draft && "pl-11")}
      />
    </div>
  );
}
