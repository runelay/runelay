import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SecretFrameProps {
  listLabel: string;
  detailLabel: string;
  list: ReactNode;
  detail: ReactNode;
  opened: boolean;
  empty?: ReactNode;
}

export function SecretFrame({ listLabel, detailLabel, list, detail, opened, empty }: SecretFrameProps) {
  return (
    <div
      data-full-bleed
      className={cn(
        "grid h-[calc(100dvh-2.5rem-max(0.5rem,env(safe-area-inset-top))-var(--compact-titlebar-height,0px))] overflow-hidden pb-[var(--nav-space,0px)] max-lg:rounded-t-xl lg:h-[calc(100dvh-1rem)] lg:rounded-xl mac-window:lg:h-[calc(100dvh-2.75rem)]",
        empty && "max-lg:overflow-y-auto",
        !empty && "lg:grid-cols-[288px_minmax(0,1fr)]",
      )}
    >
      {empty ?? (
        <div className="contents">
          <section aria-label={listLabel} className={cn("flex min-h-0 min-w-0 flex-col", opened && "max-lg:hidden")}>
            {list}
          </section>
          <section
            aria-label={detailLabel}
            className={cn(
              "flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain pb-(--island-space,0px) lg:hairline-l",
              !opened && "max-lg:hidden",
            )}
          >
            {detail}
          </section>
        </div>
      )}
    </div>
  );
}
