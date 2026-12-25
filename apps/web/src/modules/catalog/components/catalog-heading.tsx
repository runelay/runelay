import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";

interface CatalogHeadingProps {
  title?: string;
  total: number;
}

export function CatalogHeading({ title, total }: CatalogHeadingProps) {
  const t = useT();

  return (
    <div className="flex min-h-7 items-center gap-3 px-3">
      <Link
        to="/connectors"
        search={{}}
        className="flex shrink-0 items-center gap-1.5 rounded-md text-[13px] text-muted-foreground outline-none transition-colors duration-200 pointer-coarse:min-h-11 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <HugeiconsIcon icon={ArrowLeft02Icon} size={16} strokeWidth={1.6} />
        {t("catalog.title.catalog")}
      </Link>
      {title && <h2 className="min-w-0 truncate text-[13px] font-semibold">{title}</h2>}
      {total > 0 && (
        <span className="ml-auto shrink-0 text-[12px] text-muted-foreground tabular-nums">
          {t.plural("catalog.total", total, { count: formatNumber(total) })}
        </span>
      )}
    </div>
  );
}
