import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import { Expand } from "./expand";

interface LazyDetailsProps {
  summary: string;
  className?: string;
  keep?: boolean;
  startOpen?: boolean;
  onOpen?: (open: boolean) => void;
  children: ReactNode;
}

export function LazyDetails({ summary, className, keep, startOpen = false, onOpen, children }: LazyDetailsProps) {
  const [open, setOpen] = useState(startOpen);
  const [opened, setOpened] = useState(startOpen);
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setOpened(true);
          onOpen?.(!open);
        }}
        className={cn(
          "flex min-h-11 max-w-full items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-8",
          className,
        )}
      >
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={14}
          strokeWidth={1.8}
          aria-hidden
          className={cn(
            "shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-200",
            open && "rotate-90",
          )}
        />
        <span className="min-w-0 truncate">{summary}</span>
      </button>
      {keep ? opened && <div hidden={!open}>{children}</div> : <Expand open={open}>{children}</Expand>}
    </div>
  );
}
