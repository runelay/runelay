import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";

export const PROPOSAL_STATE_VALUES = ["draft", "pending", "approved", "rejected", "withdrawn"] as const;

export const proposalSearch = searchValidator((search: RawSearch) => ({
  query: searchString(search.query),
  state: searchEnum(PROPOSAL_STATE_VALUES, search.state),
  kind: searchEnum(["memory", "skill"], search.kind),
}));

export type ProposalSearch = ReturnType<typeof proposalSearch>;
