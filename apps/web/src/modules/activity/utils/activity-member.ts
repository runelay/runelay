import type { ActivityMemberView, ActivityUsageGroup, ActivityUsageView, TeamEntryView } from "@runelay/shared";
import type { Translator } from "@/lib/i18n/translate";

export const activityMemberLabel = (member: ActivityMemberView | null | undefined, t: Translator) => {
  if (!member) return t("activity.member.unidentified");
  if (member.kind === "member") return member.name;
  if (member.kind === "removed") return t("activity.usage.removed.member");
  if (member.kind === "restricted") return t("activity.member.restricted");
  return t.plural(member.unattributed ? "activity.member.mixed" : "activity.member.multiple", member.count);
};

export const activityMemberHint = (member: ActivityMemberView | null | undefined, t: Translator) => {
  if (!member) return t("activity.member.unidentifiedHint");
  if (member.kind === "restricted") return t("activity.member.restrictedHint");
  return undefined;
};

export const usageMemberOf = (
  { id, name, image, member }: ActivityUsageView,
  groupBy: ActivityUsageGroup,
): ActivityMemberView | null => {
  if (member) return member;
  if (groupBy === "agent" || id === null) return null;
  if (name === null) return { kind: "removed" };
  return { kind: "member", userId: id, name, email: "", image };
};

export const teamMembersOf = (team: TeamEntryView[] = []) =>
  team.flatMap((entry) => (entry.kind === "member" ? [entry] : []));
