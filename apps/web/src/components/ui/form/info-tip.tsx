import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip } from "@/components/ui/overlay/tooltip";

export function InfoTip({ content }: { content: string }) {
  return (
    <Tooltip content={content} openOnTap>
      <button
        type="button"
        aria-label={content}
        className="relative flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none after:absolute after:-inset-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 pointer-coarse:after:-top-3.5 pointer-coarse:after:-right-3.5 pointer-coarse:after:-bottom-1.5 pointer-coarse:after:-left-3.5"
      >
        <HugeiconsIcon icon={InformationCircleIcon} size={14} strokeWidth={1.5} />
      </button>
    </Tooltip>
  );
}
