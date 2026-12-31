import { PinIcon, SquareLock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderView, Visibility } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { MaskedName } from "@/components/ui/display/masked-name";
import { formatAge, formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ContextCells } from "./context-cells";
import { MemoryFolderIcon } from "./memory-folder-icon";
import { MemoryFolderLock } from "./memory-folder-lock";

interface ContextItem {
  slug: string;
  name: string;
  description: string;
  visibility: Visibility;
  updatedAt: string;
}

interface ContextRowProps {
  to: "/memory/$slug" | "/skills/$slug";
  item: ContextItem;
  icon: IconSvgElement;
  iconLabel?: string;
  folder?: MemoryFolderView;
  pinned?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  onPick?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function ContextRow({
  to,
  item,
  icon,
  iconLabel,
  folder,
  pinned,
  dimmed,
  selected,
  onPick,
  leading,
  trailing,
}: ContextRowProps) {
  const t = useT();

  return (
    <div
      className={cn(
        "flex items-center rounded-lg transition-colors duration-200 hover:bg-muted/50",
        selected && "bg-muted/60",
      )}
    >
      {leading}
      <Link
        to={to}
        params={{ slug: item.slug }}
        onClick={(event) => {
          if (!onPick) return;
          event.preventDefault();
          onPick();
        }}
        className="flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
      >
        <span title={iconLabel} className="flex shrink-0 self-start pt-0.5 text-muted-foreground">
          <HugeiconsIcon icon={icon} size={16} strokeWidth={1.7} aria-hidden />
          {iconLabel && <span className="sr-only">{iconLabel}</span>}
        </span>
        <ContextCells
          name={
            <>
              <MaskedName value={item.name} className={cn(dimmed && "text-muted-foreground")} />
              {pinned && (
                <span title={t("memory.pin.label")} className="flex shrink-0 text-muted-foreground">
                  <HugeiconsIcon icon={PinIcon} size={13} strokeWidth={1.8} aria-hidden />
                  <span className="sr-only">{t("memory.pin.label")}</span>
                </span>
              )}
              {item.visibility === "private" && (
                <span title={t("teams.visibility.privateHint")} className="flex shrink-0 text-muted-foreground">
                  <HugeiconsIcon icon={SquareLock02Icon} size={13} strokeWidth={1.8} aria-hidden />
                  <span className="sr-only">{t("teams.visibility.privateBadge")}</span>
                </span>
              )}
            </>
          }
          description={
            <span className="line-clamp-1 [overflow-wrap:anywhere]">
              {item.description || <MaskedName value={item.slug} />}
            </span>
          }
          folder={
            folder && (
              <>
                <MemoryFolderIcon color={folder.color} image={folder.image} size="xs" />
                <span className="truncate">{folder.name}</span>
                {folder.roleIds && <MemoryFolderLock />}
              </>
            )
          }
          updatedAt={
            <time dateTime={item.updatedAt} title={formatDateTime(item.updatedAt)}>
              {formatAge(item.updatedAt)}
            </time>
          }
        />
      </Link>
      {trailing}
    </div>
  );
}
