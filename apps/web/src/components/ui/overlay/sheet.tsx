import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, m } from "motion/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  side?: "left" | "right" | "bottom";
  trigger?: ReactNode;
  hideHeader?: boolean;
  contentClassName?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = "right",
  trigger,
  hideHeader = false,
  contentClassName,
}: SheetProps) {
  const t = useT();
  const bottom = side === "bottom";
  const offscreen = bottom ? { y: "100%" } : { x: side === "left" ? "-100%" : "100%" };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>}
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild>
              <m.div
                onClick={(event) => event.stopPropagation()}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="fixed inset-0 z-50 bg-foreground/35 backdrop-blur-[2px]"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content asChild {...(description ? {} : { "aria-describedby": undefined })}>
              <m.div
                onClick={(event) => event.stopPropagation()}
                initial={offscreen}
                animate={bottom ? { y: 0 } : { x: 0 }}
                exit={offscreen}
                transition={{ type: "spring", stiffness: 420, damping: 38, mass: 0.8 }}
                className={cn(
                  "fixed z-50 flex flex-col pb-[env(safe-area-inset-bottom)] text-foreground shadow-xl outline-none",
                  bottom
                    ? "inset-x-0 bottom-0 mx-auto h-[min(88dvh,44rem)] max-w-lg rounded-t-3xl bg-panel"
                    : "inset-y-0 w-[min(20rem,calc(100vw-3rem))] bg-sidebar pt-[env(safe-area-inset-top)]",
                  side === "left" && "left-0",
                  side === "right" && "right-0",
                  contentClassName,
                )}
              >
                <div
                  className={cn(
                    "flex items-start gap-3 px-4 pt-4 pb-2",
                    bottom && "shrink-0 items-center pt-2 pb-0",
                    hideHeader && "sr-only",
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <DialogPrimitive.Title className="truncate text-[15px] font-semibold">
                      {title}
                    </DialogPrimitive.Title>
                    {description && (
                      <DialogPrimitive.Description className="text-[13px] text-muted-foreground">
                        {description}
                      </DialogPrimitive.Description>
                    )}
                  </div>
                  <DialogPrimitive.Close
                    className={cn(
                      "-mr-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground pressable hover:bg-muted/60 hover:text-foreground",
                      bottom && "size-11",
                    )}
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} />
                    <span className="sr-only">{t("common.actions.close")}</span>
                  </DialogPrimitive.Close>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
              </m.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
