import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { INVITATION_LABEL_MAX } from "@runelay/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type ChangeEvent, type KeyboardEvent, useCallback, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MEMBER_SEARCH_DELAY_MS } from "@/modules/activity/constants/activity-filters.constants";
import { teamMembersOf } from "@/modules/activity/utils/activity-member";
import { teamQuery } from "@/modules/teams/api/teams.api";
import { MemberOption } from "./member-option";
import { MemberPickerSkeleton } from "./member-picker-skeleton";

interface MemberPickerProps {
  value?: string;
  onSelect: (memberId?: string) => void;
}

export function MemberPicker({ value, onSelect }: MemberPickerProps) {
  const t = useT();
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [answered, setAnswered] = useState("");
  const [moved, setMoved] = useState<number | null>(null);
  const {
    data: team,
    error,
    isPlaceholderData,
    refetch,
  } = useQuery({ ...teamQuery({ query, status: "member" }), placeholderData: keepPreviousData });

  if (team && !isPlaceholderData && answered !== query) setAnswered(query);

  const members = teamMembersOf(team);
  const options = answered ? members : [null, ...members];
  const chosen = Math.max(
    0,
    options.findIndex((member) => member?.userId === value),
  );
  const active = Math.min(moved ?? chosen, options.length - 1);
  const settled = team !== undefined && !isPlaceholderData && draft.trim() === query;
  const stale = team !== undefined && !settled;
  const optionId = (index: number) => `${listId}-${index}`;

  const cancelOnLeave = useCallback(() => () => clearTimeout(timer.current), []);

  const choose = (memberId?: string) => {
    if (settled) onSelect(memberId);
  };

  const highlight = (index: number) => {
    if (settled) setMoved(index);
  };

  const search = ({ target }: ChangeEvent<HTMLInputElement>) => {
    setDraft(target.value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMoved(null);
      setQuery(target.value.trim());
    }, MEMBER_SEARCH_DELAY_MS);
  };

  const move = (step: number) => {
    if (options.length === 0) return;
    const next = (active + step + options.length) % options.length;
    setMoved(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };

  const navigate = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const { key } = event;
    if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Enter") return;
    event.preventDefault();
    if (key === "ArrowDown") return move(1);
    if (key === "ArrowUp") return move(-1);
    if (options.length > 0) choose(options[active]?.userId);
  };

  return (
    <div ref={cancelOnLeave} className="flex flex-col gap-1.5">
      <div className="relative">
        <HugeiconsIcon
          icon={Search01Icon}
          size={16}
          strokeWidth={1.6}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          role="combobox"
          aria-expanded
          aria-autocomplete="list"
          aria-controls={listId}
          aria-activedescendant={team && options.length > 0 ? optionId(active) : undefined}
          aria-label={t("activity.filters.searchMember")}
          placeholder={t("activity.filters.searchMember")}
          maxLength={INVITATION_LABEL_MAX}
          value={draft}
          onChange={search}
          onKeyDown={navigate}
          className="h-11 pl-9 sm:h-9"
        />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label={t("activity.filters.member")}
        aria-busy={!settled && !error}
        className={cn(
          "flex max-h-64 flex-col gap-0.5 overflow-y-auto overscroll-contain transition-opacity duration-200",
          stale && "opacity-60",
        )}
      >
        {team &&
          options.map((member, index) => (
            <MemberOption
              key={member?.userId ?? "all"}
              id={optionId(index)}
              member={member}
              selected={member?.userId === value}
              active={index === active}
              disabled={stale}
              onSelect={() => choose(member?.userId)}
              onHover={() => highlight(index)}
            />
          ))}
      </div>
      {!error && !settled && (!team || options.length === 0) && <MemberPickerSkeleton />}
      {settled && options.length === 0 && (
        <p role="status" className="px-2.5 py-4 text-center text-[13px] text-muted-foreground">
          {t("activity.filters.noMembers")}
        </p>
      )}
      {!team && error && (
        <div role="alert" className="flex flex-col items-center gap-2 px-2.5 py-4 text-center">
          <p className="text-[13px] text-muted-foreground">{t("activity.filters.membersFailed")}</p>
          <Button variant="glass" size="sm" onClick={() => void refetch()} className="h-11 sm:h-8">
            {t("activity.filters.retry")}
          </Button>
        </div>
      )}
    </div>
  );
}
