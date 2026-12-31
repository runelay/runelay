import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatedCount } from "@/components/ui/display/animated-count";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { knowledgeCounts } from "@/modules/knowledge/api";
import { PROPOSAL_STATES } from "@/modules/knowledge/proposal-status";
import type { NavTotalKind } from "./nav.types";

const MAX_SHOWN = 99;

export function NavTotal({ kind }: { kind: NavTotalKind }) {
  const t = useT();
  const { data } = useQuery(knowledgeCounts);
  const total = data?.[kind];
  if (!total) return null;
  const count = (
    <AnimatedCount value={total} max={MAX_SHOWN} className="ml-auto shrink-0 text-[11px] text-muted-foreground" />
  );
  if (kind !== "pendingProposals") return count;
  const { icon, ink } = PROPOSAL_STATES.pending;
  return (
    <span className="relative ml-auto inline-flex shrink-0 items-center gap-1">
      <HugeiconsIcon
        icon={icon}
        size={13}
        strokeWidth={2}
        role="img"
        aria-label={t("knowledge.pendingReview")}
        className={cn("shrink-0", ink)}
      />
      {count}
    </span>
  );
}
