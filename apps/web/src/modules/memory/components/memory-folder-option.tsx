import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryFolderView } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MemoryFolderIcon } from "./memory-folder-icon";

interface MemoryFolderOptionProps {
  id: string;
  label: string;
  folder?: MemoryFolderView;
  parentName?: string;
  nested: boolean;
  active: boolean;
  selected: boolean;
  expanded?: boolean;
  onPick: () => void;
  onHover: () => void;
  onToggle: () => void;
}

export function MemoryFolderOption({
  id,
  label,
  folder,
  parentName,
  nested,
  active,
  selected,
  expanded,
  onPick,
  onHover,
  onToggle,
}: MemoryFolderOptionProps) {
  const t = useT();

  return (
    <div
      role="presentation"
      className={cn(
        "flex shrink-0 items-center rounded-lg transition-colors duration-150",
        active && "bg-foreground/[0.06]",
      )}
      onPointerMove={() => {
        if (!active) onHover();
      }}
    >
      <button
        type="button"
        id={id}
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onPick}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center gap-2.5 py-1 pr-2 pl-2 text-left text-[13px] font-medium outline-none sm:min-h-9",
          nested && "pl-7",
        )}
      >
        <MemoryFolderIcon color={folder?.color} image={folder?.image} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{label}</span>
          {parentName && <span className="truncate text-[12px] font-normal text-muted-foreground">{parentName}</span>}
        </span>
        <HugeiconsIcon
          icon={Tick02Icon}
          size={15}
          strokeWidth={2}
          aria-hidden
          className={cn("shrink-0", !selected && "opacity-0")}
        />
      </button>
      {expanded !== undefined && (
        <button
          type="button"
          aria-label={t("memory.folders.showChildren", { name: label })}
          aria-expanded={expanded}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onToggle}
          className="flex size-11 shrink-0 items-center justify-end rounded-lg pr-2 text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 sm:size-9"
        >
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            className={cn("transition-transform duration-200", !expanded && "-rotate-90")}
          />
        </button>
      )}
    </div>
  );
}
