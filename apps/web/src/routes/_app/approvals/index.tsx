import { createFileRoute, redirect } from "@tanstack/react-router";
import { type RawSearch, searchEnum, searchValidator } from "@/lib/search-params";

const validateSearch = searchValidator((search: RawSearch) => ({ tab: searchEnum(["history"], search.tab) }));

export const Route = createFileRoute("/_app/approvals/")({
  validateSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/settings/policies", search: { tab: "requests", status: search.tab }, replace: true });
  },
});
