import { TABLE_HEAD } from "@/components/ui/data/table-surface";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMORY_USAGE_COLUMNS, MEMORY_USAGE_GRID } from "@/modules/activity/constants/usage.constants";

export function MemoryUsageHeader() {
  const t = useT();
  return (
    <thead className="hidden @xl:block">
      <tr className={cn(MEMORY_USAGE_GRID, TABLE_HEAD)}>
        {MEMORY_USAGE_COLUMNS.map((column) => (
          <th key={column} scope="col" className="text-left font-medium last:text-right">
            {t(`activity.usage.columns.${column}`)}
          </th>
        ))}
      </tr>
    </thead>
  );
}
