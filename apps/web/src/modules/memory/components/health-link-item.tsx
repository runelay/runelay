import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { MaskedName } from "@/components/ui/display/masked-name";

interface HealthLinkItemProps {
  slug: string;
  name: string;
  meta?: ReactNode;
}

export function HealthLinkItem({ slug, name, meta }: HealthLinkItemProps) {
  return (
    <li>
      <Link
        to="/memory/$slug"
        params={{ slug }}
        className="flex min-h-11 items-center gap-2 rounded-md px-2 text-[12px] text-muted-foreground outline-none transition-colors duration-200 hover:bg-foreground/[0.04] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset lg:min-h-7"
      >
        <MaskedName value={name} className="flex-1" />
        {meta && <span className="max-w-1/2 shrink-0 truncate tabular-nums">{meta}</span>}
      </Link>
    </li>
  );
}
