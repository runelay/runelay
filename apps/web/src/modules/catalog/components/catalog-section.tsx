import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CatalogSectionView } from "@runelay/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useId, useState } from "react";
import { AnimatedHeight } from "@/components/layout/animated-height";
import { Button } from "@/components/ui/action/button";
import { LoadMoreSentinel } from "@/components/ui/data/load-more-sentinel";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/locale";
import { catalogSectionQuery } from "@/modules/catalog/api/catalog.api";
import { CatalogItemRow } from "./catalog-item-row";

interface CatalogSectionProps {
  section: CatalogSectionView;
  query?: string;
  pinned?: boolean;
}

const TOGGLE =
  "mx-3 mt-1 w-fit rounded-md py-1 text-[12px] font-medium text-muted-foreground outline-none transition-colors duration-200 pointer-coarse:min-h-11 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30";

export function CatalogSection({ section, query, pinned = false }: CatalogSectionProps) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(true);
  const [wanted, setExpanded] = useState(false);
  const canExpand = section.total > section.items.length;
  const expanded = canExpand && (wanted || pinned);
  const contentId = useId();
  const pages = useInfiniteQuery({ ...catalogSectionQuery(locale, section.id, query), enabled: expanded });

  const paged = pages.data?.pages.flatMap((page) => page.sections[0]?.items ?? []);
  const items = expanded && paged && paged.length > 0 ? paged : section.items;
  const total = formatNumber(section.total);

  return (
    <section className="flex flex-col gap-1">
      <h2 className="flex">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={contentId}
          className="flex w-fit items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-semibold text-foreground outline-none transition-colors duration-200 pointer-coarse:min-h-11 hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          {section.title}
          <span className="text-[12px] font-normal text-muted-foreground tabular-nums">{total}</span>
          <m.span
            initial={false}
            animate={{ rotate: open ? 0 : -90 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="flex"
          >
            <HugeiconsIcon icon={ArrowDown01Icon} size={15} strokeWidth={1.8} className="text-muted-foreground" />
          </m.span>
        </button>
      </h2>
      <AnimatedHeight instant={expanded}>
        {open && (
          <div id={contentId} className="flex flex-col">
            <ul className="grid gap-x-2 md:grid-cols-2">
              {items.map((connector) => (
                <li key={connector.id} className="list-row-lazy">
                  <CatalogItemRow connector={connector} />
                </li>
              ))}
            </ul>
            {canExpand && !expanded && (
              <button type="button" onClick={() => setExpanded(true)} className={TOGGLE}>
                {t("catalog.showAll", { count: total })}
              </button>
            )}
            {expanded && pages.isError && (
              <div className="flex justify-center py-2">
                <Button
                  size="sm"
                  variant="glass"
                  loading={pages.isFetching}
                  onClick={() => (pages.data ? pages.fetchNextPage() : pages.refetch())}
                >
                  {t("catalog.retry")}
                </Button>
              </div>
            )}
            {expanded && !pages.isError && (
              <LoadMoreSentinel
                active={pages.hasNextPage}
                busy={pages.isFetching}
                rootMargin="480px"
                onReach={() => pages.fetchNextPage()}
              />
            )}
            {expanded && !pinned && (
              <button type="button" onClick={() => setExpanded(false)} className={TOGGLE}>
                {t("catalog.showLess")}
              </button>
            )}
          </div>
        )}
      </AnimatedHeight>
    </section>
  );
}
