import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ConflictSearch } from "./conflict-search";

export function ConflictGone({ search }: { search: ConflictSearch }) {
  const t = useT();
  return (
    <EmptyState
      icon={CheckmarkCircle02Icon}
      title={t("knowledge.pairGone")}
      description={t("knowledge.pairGoneHint")}
      action={
        <Link
          to="/memory"
          search={{ view: "conflicts", ...search }}
          replace
          className={cn(buttonVariants({ variant: "glass" }), "max-sm:h-11")}
        >
          {t("knowledge.seeConflicts")}
        </Link>
      }
    />
  );
}
