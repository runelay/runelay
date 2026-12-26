import { Alert02Icon, UserSearch01Icon } from "@hugeicons/core-free-icons";
import type { MeView } from "@runelay/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { StaggerIn } from "@/components/layout/stagger-in";
import { StaggerItem } from "@/components/layout/stagger-item";
import { Button } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { translateError, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { type TeamFilter, teamQuery } from "@/modules/teams/api/teams.api";
import { MEMBER_GRID } from "@/modules/teams/constants/teams.constants";
import { useCan } from "@/modules/teams/hooks/use-can";
import { teamEntryKey } from "@/modules/teams/hooks/use-invitation-actions";
import { memberAccess } from "@/modules/teams/utils/member-access";
import { InviteRow } from "./invite-row";
import { MemberRow } from "./member-row";
import { MemberRowsSkeleton } from "./member-rows-skeleton";

interface MemberTableProps {
  me: MeView;
  filter: TeamFilter;
}

export function MemberTable({ me, filter }: MemberTableProps) {
  const t = useT();
  const still = useReducedMotion();
  const canManage = useCan("members.manage");
  const {
    data: entries,
    error,
    isPlaceholderData,
    refetch,
  } = useQuery({ ...teamQuery(filter), placeholderData: keepPreviousData });

  if (!entries && error)
    return (
      <div role="alert">
        <EmptyState
          icon={Alert02Icon}
          title={t("teams.members.loadFailed")}
          description={translateError(error)}
          action={
            <Button type="button" variant="glass" size="sm" onClick={() => void refetch()}>
              {t("teams.members.retry")}
            </Button>
          }
        />
      </div>
    );

  if (!entries) return <MemberRowsSkeleton />;

  if (entries.length === 0)
    return (
      <EmptyState
        icon={UserSearch01Icon}
        title={t("teams.members.emptyTitle")}
        description={t("teams.members.emptyDescription")}
      />
    );

  const hasActions = entries.some((entry) => {
    if (entry.kind === "invite") return true;
    const { manageable, canLeave } = memberAccess(entry, me, canManage);
    return manageable || canLeave;
  });

  return (
    <div
      aria-busy={isPlaceholderData || undefined}
      className={cn(
        "flex flex-col rounded-xl bg-muted/60 dark:bg-card p-1.5 transition-opacity duration-200",
        isPlaceholderData && "opacity-70",
      )}
    >
      <div
        aria-hidden
        className={cn(MEMBER_GRID, "hidden px-3 pt-1.5 pb-2 text-[11px] font-medium text-muted-foreground sm:grid")}
      >
        <span>{t("teams.members.columns.member")}</span>
        <span>{t("teams.members.columns.role")}</span>
        <span>{t("teams.members.columns.joined")}</span>
        {hasActions && <span className="text-right">{t("teams.members.columns.actions")}</span>}
      </div>
      <StaggerIn gap={0.04}>
        <ul className="flex flex-col gap-1">
          <AnimatePresence>
            {entries.map((entry) => (
              <m.li
                key={teamEntryKey(entry)}
                layout={!still}
                exit={{ opacity: 0, height: 0, transition: still ? UI_REDUCED_MOTION : UI_SPRING }}
                transition={still ? UI_REDUCED_MOTION : UI_SPRING}
              >
                <StaggerItem>
                  {entry.kind === "member" ? <MemberRow member={entry} me={me} /> : <InviteRow invitation={entry} />}
                </StaggerItem>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      </StaggerIn>
    </div>
  );
}
