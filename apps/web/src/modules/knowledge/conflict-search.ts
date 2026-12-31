import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";

export const CONFLICT_REASON_VALUES = ["conflict", "repeated"] as const;

export const conflictSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  reason: searchEnum(CONFLICT_REASON_VALUES, search.reason),
  folder: searchString(search.folder),
}));

export type ConflictSearch = ReturnType<typeof conflictSearch>;

export const conflictFilters = ({ query, reason, folder }: ConflictSearch) => ({ q: query, reason, folderId: folder });
