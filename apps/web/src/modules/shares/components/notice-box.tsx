import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

export function NoticeBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="note" className="flex w-full gap-3 rounded-xl bg-warning/12 px-3.5 py-3 text-[13px]">
      <HugeiconsIcon icon={Alert02Icon} size={18} strokeWidth={1.6} className="mt-px shrink-0 text-warning" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">{title}</p>
        {children}
      </div>
    </div>
  );
}
