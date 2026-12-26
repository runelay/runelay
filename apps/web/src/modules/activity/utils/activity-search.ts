import { ACTIVITY_STATUSES, ACTIVITY_USAGE_GROUPS, ACTIVITY_USAGE_SORTS } from "@runelay/shared";
import { type RawSearch, searchEnum, searchString } from "@/lib/search-params";
import { EVENT_KINDS } from "@/modules/activity/constants/activity-filters.constants";
import { USAGE_RANGES } from "@/modules/activity/constants/usage.constants";

const textOf = (value: unknown) => searchString(value)?.trim() || undefined;

export const usageSearchOf = (search: RawSearch) => ({
  memberId: textOf(search.memberId),
  query: searchString(search.query),
  days: USAGE_RANGES.find((days) => days === Number(search.days)),
  groupBy: searchEnum(ACTIVITY_USAGE_GROUPS, search.groupBy),
  sort: searchEnum(ACTIVITY_USAGE_SORTS, search.sort),
});

export const callsSearchOf = (search: RawSearch) => ({
  keyId: searchString(search.keyId),
  memberId: textOf(search.memberId),
  source: searchString(search.source),
  kind: searchEnum(EVENT_KINDS, search.kind),
  status: searchEnum(ACTIVITY_STATUSES, search.status),
  query: searchString(search.query),
});
