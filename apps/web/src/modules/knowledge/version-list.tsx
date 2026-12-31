import { type ReactNode, useState } from "react";
import { TABLE_BODY, TABLE_FRAME } from "@/components/ui/data/table-surface";
import { useT } from "@/lib/i18n";
import { Expand } from "./expand";
import { type Version, VersionRow } from "./version-row";

interface VersionListProps {
  current: Version;
  past: Version[];
  compare: (id: number, close: () => void) => ReactNode;
  end?: ReactNode;
}

export function VersionList({ current, past, compare, end }: VersionListProps) {
  const t = useT();
  const [open, setOpen] = useState<number>();
  const close = () => setOpen(undefined);

  return (
    <div className="grid min-w-0 gap-3">
      <div className={TABLE_FRAME}>
        <ul className={TABLE_BODY}>
          <li>
            <VersionRow version={current} />
          </li>
          {past.map((version) => (
            <li key={version.id} className="min-w-0">
              <VersionRow
                version={version}
                open={open === version.id}
                onToggle={() => setOpen(open === version.id ? undefined : version.id)}
              />
              <Expand open={open === version.id}>
                <div className="px-3 pt-2 pb-3 text-[13px]">{compare(version.id, close)}</div>
              </Expand>
            </li>
          ))}
        </ul>
      </div>
      {!past.length && <p className="text-[13px] text-muted-foreground">{t("memory.versions.empty")}</p>}
      {end}
    </div>
  );
}
