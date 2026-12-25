import { Alert02Icon, ArrowRight01Icon, File01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, m } from "motion/react";
import { CopyButton } from "@/components/ui/action/copy-button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { formatBytes } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Clamped } from "./clamped";
import { SharedText } from "./shared-text";

interface SharedFileRowProps {
  path: string;
  content: string;
  marked: boolean;
  open: boolean;
  onToggle: () => void;
}

export function SharedFileRow({ path, content, marked, open, onToggle }: SharedFileRowProps) {
  const t = useT();
  const nameAt = path.lastIndexOf("/") + 1;

  return (
    <div>
      <button
        type="button"
        data-sound="tap"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-12 w-full items-center gap-3 px-4.5 py-2 text-left outline-none transition-colors duration-200 hover:bg-foreground/[0.03] focus-visible:bg-foreground/[0.06]"
      >
        <HugeiconsIcon icon={File01Icon} size={17} strokeWidth={1.6} className="shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 font-mono text-[12.5px] leading-[18px] wrap-anywhere">
          <span className="text-muted-foreground">
            <SharedText text={path.slice(0, nameAt)} />
          </span>
          <SharedText text={path.slice(nameAt)} />
        </span>
        {marked && (
          <span className="shrink-0 text-warning">
            <HugeiconsIcon icon={Alert02Icon} size={15} strokeWidth={1.8} />
            <span className="sr-only">{t("shares.review.hidden.command")}</span>
          </span>
        )}
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatBytes(content.length)}</span>
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={15}
          strokeWidth={1.8}
          className={cn("shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-90")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={UI_SPRING}
            className="overflow-hidden"
          >
            <div className="relative mx-2 mb-2 rounded-lg bg-foreground/[0.05] px-3.5 py-3">
              <CopyButton value={content} className="absolute top-1 right-1 size-11 text-muted-foreground sm:size-8" />
              <Clamped>
                <pre className="pr-10 font-mono text-[12.5px] leading-5 whitespace-pre-wrap wrap-anywhere">
                  {content ? <SharedText text={content} /> : t("shares.content.empty")}
                </pre>
              </Clamped>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
