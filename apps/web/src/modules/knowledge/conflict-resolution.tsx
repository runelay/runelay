import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { KnowledgeConflictIds, KnowledgeConflictPair } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { read } from "./api";
import { ConflictGone } from "./conflict-gone";
import { ConflictPairSkeleton } from "./conflict-pair-skeleton";
import { ConflictPairView } from "./conflict-pair-view";
import type { ConflictSearch } from "./conflict-search";
import { Notice } from "./notice";
import { pairPath } from "./use-resolve-conflict";

const HIDDEN = [401, 403, 404];

interface ConflictResolutionProps {
  ids: KnowledgeConflictIds;
  search: ConflictSearch;
}

export function ConflictResolution({ ids, search }: ConflictResolutionProps) {
  const t = useT();
  const query = useQuery(read<KnowledgeConflictPair>(pairPath(ids, search)));
  const gone = query.error instanceof ApiError && HIDDEN.includes(query.error.status);
  return (
    <section className={`${SENSITIVE_CLASS} flex min-w-0 flex-col gap-3`}>
      <Link
        to="/memory"
        search={{ view: "conflicts", ...search }}
        className="flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-[13px] text-muted-foreground outline-none transition-colors duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-6"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} aria-hidden />
        {t("knowledge.conflicts")}
      </Link>
      {gone ? (
        <ConflictGone search={search} />
      ) : query.data ? (
        <ConflictPairView key={`${ids.itemId}:${ids.otherId}`} pair={query.data} search={search} />
      ) : query.isError ? (
        <Notice query={query} />
      ) : (
        <ConflictPairSkeleton />
      )}
    </section>
  );
}
