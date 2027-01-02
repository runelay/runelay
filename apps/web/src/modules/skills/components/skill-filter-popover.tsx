import { MEMORY_FOLDER_NONE, type MemoryFolderView, type Visibility } from "@runelay/shared";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { FilterPopover } from "@/modules/knowledge/filter-popover";
import { VisibilityField } from "@/modules/memory/components/visibility-field";
import { findFolder } from "@/modules/memory/utils/memory-folders";

const ALL_FOLDERS = "all";

interface SkillFilters {
  visibility?: Visibility;
  folder?: string;
}

interface SkillFilterPopoverProps extends SkillFilters {
  folders: MemoryFolderView[];
  onChange: (filters: SkillFilters) => void;
}

export function SkillFilterPopover({ folders, visibility, folder, onChange }: SkillFilterPopoverProps) {
  const t = useT();
  const browsed = folder && folder !== MEMORY_FOLDER_NONE ? folder : undefined;

  return (
    <FilterPopover
      active={Boolean(visibility || folder)}
      onClear={() => onChange({ visibility: undefined, folder: undefined })}
    >
      <div className="flex flex-col gap-1.5 px-1 pb-1">
        <span className="px-1.5 text-[12px] font-medium text-muted-foreground">{t("memory.folders.field")}</span>
        <Select<string>
          label={t("memory.folders.field")}
          value={folder ?? ALL_FOLDERS}
          onChange={(next) => onChange({ visibility, folder: next === ALL_FOLDERS ? undefined : next })}
          options={[
            { value: ALL_FOLDERS, label: t("memory.folders.all") },
            { value: MEMORY_FOLDER_NONE, label: t("memory.folders.none") },
            ...(browsed
              ? [{ value: browsed, label: findFolder(folders, browsed)?.name ?? t("memory.folders.field") }]
              : []),
          ]}
          className="h-11 sm:h-9"
        />
      </div>
      <VisibilityField value={visibility} onChange={(next) => onChange({ visibility: next, folder })} />
    </FilterPopover>
  );
}
