import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";
import type { ConflictChoice } from "./conflict-text";

interface ConflictChoiceRowProps {
  label: string;
  choice?: ConflictChoice;
  locked?: boolean;
  onChoose: (choice: ConflictChoice) => void;
}

export function ConflictChoiceRow({ label, choice, locked, onChoose }: ConflictChoiceRowProps) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-muted/50 px-3 py-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <SegmentedControl<ConflictChoice | "">
        label={label}
        value={choice ?? ""}
        className={locked ? "pointer-events-none opacity-50" : undefined}
        options={[
          { value: "left", label: t("knowledge.useFirst") },
          { value: "right", label: t("knowledge.useSecond") },
          { value: "both", label: t("knowledge.useBoth") },
        ]}
        onChange={(next) => {
          if (next && !locked) onChoose(next);
        }}
      />
    </div>
  );
}
