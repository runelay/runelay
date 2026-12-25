import type { IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderColor } from "@runelay/shared";
import type { ReactNode } from "react";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { cn } from "@/lib/utils";

interface SettingsRowBase {
  title: ReactNode;
  tag?: string;
  detail?: ReactNode;
  stacked?: boolean;
  children?: ReactNode;
}

type SettingsRowProps = SettingsRowBase &
  ({ icon: IconSvgElement; color: MemoryFolderColor; leading?: never } | { leading: ReactNode; icon?: never });

export function SettingsRow(props: SettingsRowProps) {
  const { title, tag, detail, stacked = false, children } = props;

  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5">
      {props.icon ? <GlassTile icon={props.icon} color={props.color} size="md" /> : props.leading}
      <div className="flex min-w-36 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-2 text-[13px] leading-[18px] font-medium">
          <span className="min-w-0 wrap-anywhere">{title}</span>
          {tag && (
            <span className="rounded-md bg-success/15 px-1.5 text-[11px] leading-[18px] text-success">{tag}</span>
          )}
        </div>
        {detail && <div className="text-xs text-pretty wrap-anywhere text-muted-foreground">{detail}</div>}
      </div>
      {children && (
        <div className={cn("ml-auto flex shrink-0 items-center gap-2", stacked && "max-sm:w-full max-sm:pl-10.5")}>
          {children}
        </div>
      )}
    </div>
  );
}
