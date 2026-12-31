import type { Visibility } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { VisibilityFilter } from "@/modules/teams/components/visibility-filter";

interface VisibilityFieldProps {
  value?: Visibility;
  onChange: (value: Visibility | undefined) => void;
}

export function VisibilityField({ value, onChange }: VisibilityFieldProps) {
  const t = useT();

  return (
    <div className="mt-1 flex flex-col gap-1.5 px-1 pb-1">
      <span className="px-1.5 text-[12px] font-medium text-muted-foreground">{t("teams.visibility.label")}</span>
      <VisibilityFilter fullWidth value={value} onChange={onChange} />
    </div>
  );
}
