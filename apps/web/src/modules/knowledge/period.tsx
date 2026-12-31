import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";

interface PeriodProps {
  days: 30 | undefined;
  onChange: (days: 30 | undefined) => void;
  fullWidth?: boolean;
}

export function Period({ days, onChange, fullWidth }: PeriodProps) {
  const t = useT();
  return (
    <SegmentedControl
      value={days ? "30" : "7"}
      label={t("knowledge.period")}
      fullWidth={fullWidth}
      options={[
        { value: "7", label: t("knowledge.week") },
        { value: "30", label: t("knowledge.month") },
      ]}
      onChange={(value) => onChange(value === "30" ? 30 : undefined)}
    />
  );
}
