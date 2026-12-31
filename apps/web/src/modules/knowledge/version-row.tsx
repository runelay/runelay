import { ArrowDown01Icon, HistoryIcon, Robot01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { actorOf } from "./event-line";
import { LIBRARY_ROW } from "./library-row";

export interface Version {
  id: number;
  at: string;
  editorName?: string | null;
  editedByAgent?: boolean;
}

interface VersionRowProps {
  version: Version;
  open?: boolean;
  onToggle?: () => void;
}

const MAIN = "min-w-0 truncate text-[13px] font-medium text-foreground";

export function VersionRow({ version, open = false, onToggle }: VersionRowProps) {
  const t = useT();
  const { at, editorName = null, editedByAgent = false } = version;
  const known = editedByAgent || !!editorName;
  const content = (
    <>
      <HugeiconsIcon
        icon={editedByAgent ? Robot01Icon : editorName ? UserIcon : HistoryIcon}
        size={16}
        strokeWidth={1.7}
        aria-hidden
        className="shrink-0"
      />
      {known && <span className={MAIN}>{actorOf(editorName, editedByAgent, t)}</span>}
      <time dateTime={at} className={known ? "shrink-0" : MAIN}>
        {formatDateTime(at)}
      </time>
      {onToggle ? (
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={15}
          strokeWidth={1.8}
          aria-hidden
          className={cn(
            "ml-auto shrink-0 motion-safe:transition-transform motion-safe:duration-200",
            open && "rotate-180",
          )}
        />
      ) : (
        <span className="ml-auto shrink-0 rounded-sm bg-foreground/[0.06] px-2 py-0.5 text-[11px] leading-4 font-medium">
          {t("knowledge.currentVersion")}
        </span>
      )}
    </>
  );
  const className = cn(LIBRARY_ROW, "min-h-11 sm:min-h-9");

  return onToggle ? (
    <button type="button" aria-expanded={open} onClick={onToggle} className={className}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
