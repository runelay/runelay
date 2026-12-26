import type { SourceToolsFilter } from "@/modules/sources/api/sources.api";

export type ToolListState = "failed" | "listed" | "filtered" | "none";

interface ToolListFacts {
  failed: boolean;
  count: number;
  filter: SourceToolsFilter;
}

export const toolListState = ({ failed, count, filter }: ToolListFacts): ToolListState => {
  if (failed) return "failed";
  if (count > 0) return "listed";
  return filter.query || filter.access ? "filtered" : "none";
};
