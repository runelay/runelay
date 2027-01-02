import { ArrowDown01Icon, Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryFolderView } from "@runelay/shared";
import { Link, linkOptions, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { type MouseEvent, useRef, useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { searchEnum } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { MEMORY_VIEWS } from "@/modules/memory/constants/memory.constants";
import type { FolderLibrary } from "@/modules/memory/hooks/use-active-memory-folder";
import { isDraftFolder, useMemoryFolderActions } from "@/modules/memory/hooks/use-memory-folder-actions";
import { findFolder, isRestrictedRoot } from "@/modules/memory/utils/memory-folders";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryFolderDialog } from "./memory-folder-dialog";
import { MemoryFolderIcon } from "./memory-folder-icon";
import { MemoryFolderLock } from "./memory-folder-lock";

interface MemoryFolderNavItemProps {
  id: string;
  name: string;
  count: number;
  scope: string;
  activeFolder?: string;
  library: FolderLibrary;
  onList: boolean;
  folder?: MemoryFolderView;
  folders: MemoryFolderView[];
  nested?: boolean;
  expanded?: boolean;
  onToggle: () => void;
  manageable?: boolean;
  onNavigate?: () => void;
}

export function MemoryFolderNavItem({
  id,
  name,
  count,
  scope,
  activeFolder,
  library,
  onList,
  folder,
  folders,
  nested = false,
  expanded,
  onToggle,
  manageable = false,
  onNavigate,
}: MemoryFolderNavItemProps) {
  const t = useT();
  const navigate = useNavigate();
  const canRestrict = useCan("roles.manage");
  const { remove } = useMemoryFolderActions();
  const moreRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const active = activeFolder === id;
  const editable = manageable || (canRestrict && folder?.parentId === null);
  const withMenu = editable && folder !== undefined && !isDraftFolder(folder.id);
  const deleteLocked = isRestrictedRoot(folder);
  const restrictedParent = folder?.roleIds ? findFolder(folders, folder.parentId) : undefined;

  const linkTo = (target: string | undefined) =>
    library === "/skills"
      ? linkOptions({ to: "/skills", search: (prev) => ({ ...(onList ? prev : {}), folder: target }) })
      : linkOptions({
          to: "/memory",
          search: (prev) => ({
            ...(onList ? { ...prev, view: searchEnum(MEMORY_VIEWS, prev.view) } : {}),
            folder: target,
          }),
        });

  const openMenu = (event: MouseEvent) => {
    if (!withMenu) return;
    event.preventDefault();
    setMenuOpen(true);
  };

  return (
    <div
      className={cn(
        "group relative flex items-center rounded-md pr-2.5 text-[13px] transition-colors duration-200",
        nested && "ml-8",
        active ? "text-foreground" : "text-panel-item hover:bg-sidebar-active hover:text-foreground",
      )}
    >
      <Link
        {...linkTo(active ? undefined : id)}
        onClick={onNavigate}
        onContextMenu={openMenu}
        aria-current={active ? "page" : undefined}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 pl-2.5 outline-none before:absolute before:inset-0 before:rounded-md focus-visible:before:ring-2 focus-visible:before:ring-ring/25 focus-visible:before:ring-inset lg:min-h-8"
      >
        {active && (
          <m.span
            layoutId={`${scope}-memory-folder-active`}
            transition={UI_SPRING}
            className="absolute inset-0 rounded-md bg-sidebar-active ring-1 ring-border/50"
          />
        )}
        <span className="relative flex shrink-0">
          <MemoryFolderIcon color={folder?.color} image={folder?.image} />
        </span>
        <span className="relative min-w-0 flex-1 truncate">{name}</span>
        <AnimatePresence initial={false}>{folder?.roleIds && <MemoryFolderLock key="lock" />}</AnimatePresence>
      </Link>
      {expanded !== undefined && (
        <button
          type="button"
          aria-label={t(expanded ? "memory.folders.hideChildren" : "memory.folders.showChildren", { name })}
          aria-expanded={expanded}
          onClick={onToggle}
          className="pressable relative flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-200 hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 lg:size-6"
        >
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={14}
            strokeWidth={1.8}
            aria-hidden
            className={cn("transition-transform duration-200 motion-reduce:transition-none", !expanded && "-rotate-90")}
          />
        </button>
      )}
      <span
        className={cn(
          "pointer-events-none relative ml-auto min-w-6 shrink-0 pl-1 text-right text-[11px] text-muted-foreground tabular-nums transition-opacity duration-200",
          withMenu &&
            "group-hover:opacity-0 group-has-[:focus-visible]:opacity-0 group-has-[[data-state=open]]:opacity-0 [@media(hover:none)]:mr-7",
        )}
      >
        {count}
      </span>
      {withMenu && folder && (
        <DropdownMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="start"
          className="w-48"
          trigger={
            <button
              ref={moreRef}
              type="button"
              aria-label={`${t("memory.folders.more")}: ${name}`}
              className="pressable absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-0 outline-none transition-[opacity,color] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100 lg:size-6"
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} size={14} strokeWidth={2.2} />
            </button>
          }
        >
          <DropdownMenuItem icon={PencilEdit02Icon} onSelect={() => setEditing(true)}>
            {t("memory.folders.edit")}
          </DropdownMenuItem>
          {manageable && (
            <DropdownMenuItem
              icon={Delete02Icon}
              destructive
              disabled={deleteLocked}
              onSelect={() => setConfirming(true)}
            >
              {t("memory.folders.delete")}
            </DropdownMenuItem>
          )}
          {manageable && deleteLocked && (
            <p className="px-2.5 pb-1.5 text-xs text-pretty text-muted-foreground">
              {t("memory.folders.access.deleteLocked")}
            </p>
          )}
        </DropdownMenu>
      )}
      {withMenu && folder && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          anchorRef={moreRef}
          align="start"
          title={t("memory.folders.deleteTitle", { name: folder.name })}
          description={
            restrictedParent
              ? t("memory.folders.access.deleteChildDescription", { name: restrictedParent.name })
              : t("memory.folders.deleteDescription")
          }
          confirmLabel={t("memory.folders.delete")}
          onConfirm={() => {
            if (active) navigate({ ...linkTo(undefined), replace: true });
            remove.mutate(folder);
          }}
        />
      )}
      {withMenu && folder && (
        <MemoryFolderDialog
          key={folder.id}
          open={editing}
          onOpenChange={setEditing}
          folders={folders}
          folder={folder}
        />
      )}
    </div>
  );
}
