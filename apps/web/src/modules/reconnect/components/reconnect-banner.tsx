import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { useReconnectReminder } from "../hooks/use-reconnect-reminder";

export function ReconnectBanner() {
  const t = useT();
  const { count: total, dismissAll } = useReconnectReminder();
  return (
    <AnimatePresence initial={false}>
      {total > 0 && (
        <m.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={UI_SPRING}
          className="flex flex-wrap items-center gap-x-2 overflow-hidden rounded-xl bg-muted/60 pr-3 dark:bg-card"
        >
          <Link
            to="/connectors/reconnect"
            className="group flex min-w-0 flex-1 basis-60 items-center gap-3 rounded-xl px-4 py-3 text-sm outline-none transition-colors duration-200 hover:bg-muted dark:hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <span className="size-2 shrink-0 rounded-full bg-warning" />
            <span className="flex-1">
              {t.plural("reconnect.banner.pending", total)}.{" "}
              <span className="text-muted-foreground">{t("reconnect.banner.hint")}</span>
            </span>
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={16}
              className="text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
          <Button variant="ghost" size="sm" className="my-1 ml-auto" onClick={dismissAll}>
            {t("reconnect.banner.dismissAll")}
          </Button>
        </m.div>
      )}
    </AnimatePresence>
  );
}
