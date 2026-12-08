import type { Visibility } from "@runelay/shared";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface VisibilityFilterProps {
  value?: Visibility;
  onChange: (value: Visibility | undefined) => void;
  fullWidth?: boolean;
  className?: string;
}

export function VisibilityFilter({ value, onChange, fullWidth, className }: VisibilityFilterProps) {
  const t = useT();

  return (
    <Select
      label={t("teams.visibility.label")}
      value={value ?? "all"}
      onChange={(next) => onChange(next === "all" ? undefined : next)}
      className={cn(!fullWidth && "sm:w-40", className)}
      options={[
        { value: "all", label: t("teams.visibility.all") },
        { value: "shared", label: t("teams.visibility.shared") },
        { value: "private", label: t("teams.visibility.private") },
      ]}
    />
  );
}
