import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CatalogSectionView } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { CatalogItemRow } from "./catalog-item-row";

interface CatalogSectionProps {
  section: CatalogSectionView;
  preview?: boolean;
  hideTitle?: boolean;
}

export function CatalogSection({ section, preview = false, hideTitle = false }: CatalogSectionProps) {
  const t = useT();
  const items = section.items.filter(({ featured }) => !preview || !featured);

  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-1">
      {!hideTitle && (
        <header className="flex min-h-7 items-center justify-between gap-3 px-3">
          <h2 className="min-w-0 truncate text-[13px] font-semibold">{section.title}</h2>
          {preview && section.total > section.items.length && (
            <Link
              to="/connectors"
              search={{ section: section.id }}
              className="group flex shrink-0 items-center gap-1 rounded-md text-[12px] text-muted-foreground tabular-nums outline-none transition-colors duration-200 pointer-coarse:min-h-11 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              {t("catalog.seeAll", { count: formatNumber(section.total) })}
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={1.8}
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              />
            </Link>
          )}
        </header>
      )}
      <ul className="grid gap-x-2 md:grid-cols-2">
        {items.map((connector) => (
          <li key={connector.id} className="list-row-lazy">
            <CatalogItemRow connector={connector} />
          </li>
        ))}
      </ul>
    </section>
  );
}
