import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link, type LinkOptions } from "@tanstack/react-router";

interface PanelActionRowProps {
  label: string;
  link?: LinkOptions;
  onClick?: () => void;
}

const ROW =
  "flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] text-panel-item outline-none transition-colors duration-200 hover:bg-sidebar-active hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 lg:min-h-8";

export function PanelActionRow({ label, link, onClick }: PanelActionRowProps) {
  const content = (
    <>
      <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
        <HugeiconsIcon icon={Add01Icon} size={18} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 truncate">{label}</span>
    </>
  );

  return link ? (
    <Link {...link} onClick={onClick} className={ROW}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={ROW}>
      {content}
    </button>
  );
}
