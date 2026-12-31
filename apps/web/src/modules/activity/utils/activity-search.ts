import { ACTIVITY_STATUSES, ACTIVITY_USAGE_SORTS } from "@runelay/shared";
import { type RawSearch, searchEnum, searchString } from "@/lib/search-params";
import { EVENT_KINDS } from "@/modules/activity/constants/activity-filters.constants";
import { USAGE_RANGES, USAGE_VIEWS } from "@/modules/activity/constants/usage.constants";
import { TIMELINE_EVENT_VALUES } from "@/modules/knowledge/timeline-search";

const textOf = (value: unknown) => searchString(value)?.trim() || undefined;

export const usageSearchOf = (search: RawSearch) => ({
  memberId: textOf(search.memberId),
  query: searchString(search.query),
  days: USAGE_RANGES.find((days) => days === Number(search.days)),
  groupBy: searchEnum(USAGE_VIEWS, search.groupBy),
  sort: searchEnum(ACTIVITY_USAGE_SORTS, search.sort),
  view: searchEnum(["insights"], search.view),
  event: searchEnum(TIMELINE_EVENT_VALUES, search.event),
  folder: searchString(search.folder),
  memory: searchString(search.memory),
});

export const callsSearchOf = (search: RawSearch) => ({
  keyId: searchString(search.keyId),
  memberId: textOf(search.memberId),
  source: searchString(search.source),
  kind: searchEnum(EVENT_KINDS, search.kind),
  status: searchEnum(ACTIVITY_STATUSES, search.status),
  query: searchString(search.query),
});
