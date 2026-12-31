import { ArrowLeft02Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useId, useState } from "react";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import type { DetailTab } from "./detail-tab";

export const DETAIL_COLUMNS = "grid min-w-0 gap-x-8 gap-y-4 @3xl:grid-cols-[minmax(0,1fr)_260px] @3xl:items-start";
export const DETAIL_HEADER =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @lg:items-start [&>p]:col-span-full @lg:[&>p]:col-span-1 @lg:[&>p]:col-start-2";

interface DetailLayoutProps {
  back: { to: "/skills" | "/memory"; label: string };
  tile: ReactNode;
  title: string;
  description: string;
  actions: ReactNode;
  tabs: SegmentedOption<DetailTab>[];
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
  action: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}

export function DetailLayout({
  back,
  tile,
  title,
  description,
  actions,
  tabs,
  tab,
  onTab,
  action,
  aside,
  children,
}: DetailLayoutProps) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <article className={cn(SENSITIVE_CLASS, "@container flex min-w-0 flex-col gap-4")}>
      <Link
        to={back.to}
        className="flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-[13px] text-muted-foreground outline-none transition-colors duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
      >
        <HugeiconsIcon icon={ArrowLeft02Icon} size={16} strokeWidth={1.6} aria-hidden />
        {back.label}
      </Link>

      <header className={DETAIL_HEADER}>
        {tile}
        <h1 className="line-clamp-2 min-w-0 text-lg leading-6 font-semibold wrap-anywhere @lg:pt-1.5" title={title}>
          {title}
        </h1>
        <div className="flex items-center gap-1">{actions}</div>
        {description && <p className="text-[13px] text-pretty wrap-anywhere text-muted-foreground">{description}</p>}
      </header>

      <div className={DETAIL_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-5">
          {(tabs.length > 1 || action) && (
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="min-w-0">
                {tabs.length > 1 && <SegmentedControl label={title} value={tab} options={tabs} onChange={onTab} />}
              </div>
              {action}
            </div>
          )}
          {children}
        </div>

        <aside aria-label={t("knowledge.details")} className="min-w-0 text-[13px] @max-3xl:order-first">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
            className="flex min-h-11 w-full items-center gap-1.5 rounded-md text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/40 @3xl:hidden"
          >
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={14}
              strokeWidth={1.8}
              aria-hidden
              className={cn(
                "text-muted-foreground motion-safe:transition-transform motion-safe:duration-200",
                open && "rotate-90",
              )}
            />
            {t("knowledge.details")}
          </button>
          <div id={id} className={cn("flex min-w-0 flex-col gap-4", !open && "@max-3xl:hidden")}>
            {aside}
          </div>
        </aside>
      </div>
    </article>
  );
}
