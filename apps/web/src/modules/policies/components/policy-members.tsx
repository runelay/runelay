import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { UserAvatar } from "@/components/layout/user-avatar";
import { Button } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Checkbox } from "@/components/ui/form/checkbox";
import { useT } from "@/lib/i18n";
import { teamQuery } from "@/modules/teams/api/teams.api";

interface PolicyMembersProps {
  selected: string[];
  onChange: (ids: string[]) => void;
}

export function PolicyMembers({ selected, onChange }: PolicyMembersProps) {
  const t = useT();
  const prefix = useId();
  const { data, error, refetch } = useQuery(teamQuery({ query: "", status: "member" }));
  const chosen = new Set(selected);
  const missing = new Set(chosen);
  const options = data?.map((member) => {
    if (member.kind !== "member") return null;
    const { id, userId, image, name, email } = member;
    missing.delete(id);
    return (
      <div
        key={id}
        className="flex min-h-11 items-center gap-3 rounded-lg px-3 transition-colors hover:bg-foreground/5"
      >
        <Checkbox
          id={`${prefix}-${id}`}
          label={`${name}, ${email}`}
          checked={chosen.has(id)}
          onCheckedChange={(checked) => onChange(checked ? [...selected, id] : selected.filter((item) => item !== id))}
        />
        <label htmlFor={`${prefix}-${id}`} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2">
          <UserAvatar name={name} seed={userId} image={image} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{email}</span>
          </span>
        </label>
      </div>
    );
  });

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1 text-[13px] font-medium">{t("teams.members.title")}</legend>
      <span className="text-xs text-muted-foreground">
        {selected.length ? t.plural("policies.memberCount", selected.length) : t("policies.form.allMembers")}
      </span>
      {error ? (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          {t("teams.members.loadFailed")}
          <Button type="button" variant="ghost" size="sm" onClick={() => void refetch()}>
            {t("teams.members.retry")}
          </Button>
        </div>
      ) : data ? (
        <div className="max-h-36 overflow-y-auto overscroll-contain rounded-lg bg-muted/40 p-1">
          {options}
          {missing.size > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-1 text-xs text-muted-foreground">
              {t("policies.form.removedMembers")}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(selected.filter((id) => !missing.has(id)))}
              >
                {t("teams.members.remove")}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <Skeleton className="h-11 w-full" />
      )}
    </fieldset>
  );
}
