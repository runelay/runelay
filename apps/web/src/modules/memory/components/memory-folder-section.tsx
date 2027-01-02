import { Add01Icon } from "@hugeicons/core-free-icons";
import type { MemoryFolderView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { PanelActionRow } from "@/components/layout/panel-action-row";
import { PanelSection } from "@/components/layout/panel-section";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { useActiveMemoryFolder } from "@/modules/memory/hooks/use-active-memory-folder";
import { findFolder, folderTotal, visibleFolders } from "@/modules/memory/utils/memory-folders";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryFolderBranch } from "./memory-folder-branch";
import { MemoryFolderDialog } from "./memory-folder-dialog";
import { MemoryFolderNavItem } from "./memory-folder-nav-item";

interface MemoryFolderSectionProps {
  scope: string;
  onNavigate?: () => void;
}

export function MemoryFolderSection({ scope, onNavigate }: MemoryFolderSectionProps) {
  const t = useT();
  const canManage = useCan("folders.manage");
  const [creating, setCreating] = useState(false);
  const { data } = useQuery(memoryFoldersQuery);
  const folders = data ?? [];
  const empty = data?.length === 0;
  if (empty && !canManage) return null;

  return (
    <PanelSection
      label="memory.folders.label"
      collapsible
      empty={empty}
      action={
        canManage &&
        !empty && (
          <IconAction
            icon={Add01Icon}
            label={t("memory.folders.create")}
            onClick={() => setCreating(true)}
            className="size-6 text-muted-foreground"
          />
        )
      }
    >
      {empty && <PanelActionRow label={t("memory.folders.createFirst")} onClick={() => setCreating(true)} />}
      <MemoryFolderList scope={scope} folders={folders} canManage={canManage} onNavigate={onNavigate} />
      <MemoryFolderDialog open={creating} onOpenChange={setCreating} folders={folders} />
    </PanelSection>
  );
}

interface FolderListProps extends MemoryFolderSectionProps {
  folders: MemoryFolderView[];
  canManage: boolean;
}

export function MemoryFolderList({ scope, folders, canManage, onNavigate }: FolderListProps) {
  const { library, onList, folder: activeFolder } = useActiveMemoryFolder();
  const count = library === "/skills" ? "skillCount" : "memoryCount";
  const [expanded, setExpanded] = useState<string | null>(() =>
    scope === "mobile" ? (findFolder(folders, activeFolder)?.parentId ?? null) : null,
  );
  const visible = visibleFolders(folders, expanded);
  const parents = new Set(folders.map(({ parentId }) => parentId));
  const shared = { scope, activeFolder, library, onList, folders, manageable: canManage, onNavigate };

  return (
    <ul className="flex flex-col gap-0.5">
      <AnimatePresence initial={false}>
        {visible.map((folder, index) => (
          <m.li
            key={folder.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ ...UI_SPRING, mass: 0.7 }}
            className={cn("relative overflow-hidden", folder.parentId && "-mt-0.5 pt-0.5")}
          >
            {folder.parentId && <MemoryFolderBranch last={!visible[index + 1]?.parentId} />}
            <MemoryFolderNavItem
              {...shared}
              id={folder.id}
              name={folder.name}
              folder={folder}
              nested={Boolean(folder.parentId)}
              expanded={parents.has(folder.id) ? expanded === folder.id : undefined}
              onToggle={() => setExpanded((current) => (current === folder.id ? null : folder.id))}
              count={folder.parentId ? folder[count] : folderTotal(folder, folders, count)}
            />
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
