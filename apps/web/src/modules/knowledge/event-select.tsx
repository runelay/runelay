import { TimelineListIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TIMELINE_EVENTS } from "./event-line";
import { TIMELINE_EVENT_VALUES, type TimelineEvent } from "./timeline-search";

const ANY = "any";

interface EventSelectProps {
  value: TimelineEvent | undefined;
  onChange: (event: TimelineEvent | undefined) => void;
  className?: string;
}

export function EventSelect({ value, onChange, className }: EventSelectProps) {
  const t = useT();
  const current = value ? TIMELINE_EVENTS[value] : { icon: TimelineListIcon, ink: "text-muted-foreground" };
  const anyIcon = (
    <HugeiconsIcon icon={TimelineListIcon} size={16} strokeWidth={1.8} aria-hidden className="text-muted-foreground" />
  );
  return (
    <Select<TimelineEvent | typeof ANY>
      variant="ghost"
      label={t("knowledge.event")}
      value={value ?? ANY}
      leading={
        <HugeiconsIcon
          icon={current.icon}
          size={16}
          strokeWidth={1.8}
          aria-hidden
          className={cn("shrink-0", current.ink)}
        />
      }
      onChange={(next) => onChange(next === ANY ? undefined : next)}
      options={[
        { value: ANY, label: t("knowledge.anyEvent"), icon: anyIcon },
        ...TIMELINE_EVENT_VALUES.map((event) => {
          const { icon, ink, label } = TIMELINE_EVENTS[event];
          return {
            value: event,
            label: t(label),
            icon: <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} aria-hidden className={ink} />,
          };
        }),
      ]}
      className={className}
    />
  );
}
