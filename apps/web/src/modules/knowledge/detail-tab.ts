import { type RawSearch, searchEnum, searchValidator } from "@/lib/search-params";

export const detailSearch = searchValidator((search: RawSearch) => ({
  tab: searchEnum(["versions", "test"], search.tab),
}));

export type DetailTab = NonNullable<ReturnType<typeof detailSearch>["tab"]> | "content";
