import { redirect } from "@tanstack/react-router";
import { type RawSearch, searchEnum, searchString } from "@/lib/search-params";
import { PROPOSAL_STATE_VALUES } from "./proposal-search";
import { TIMELINE_EVENT_VALUES } from "./timeline-search";

export const searchMonth = (value: unknown) => (Number(value) === 30 ? (30 as const) : undefined);

const memoryUsage = (search: RawSearch, query: unknown) =>
  redirect({
    to: "/usage",
    search: {
      groupBy: "memory",
      query: searchString(query),
      days: searchMonth(search.days) ?? 7,
      event: searchEnum(TIMELINE_EVENT_VALUES, search.event),
      folder: searchString(search.folder),
    },
    replace: true,
  });

export function movedAddress(pathname: string, search: RawSearch) {
  const page = pathname.replace(/\/$/, "");
  if (page === "/memory" && search.view === "timeline") return memoryUsage(search, search.query);
  if (page !== "/overview") return undefined;
  const query = searchString(search.q);
  const days = searchMonth(search.days);
  const replace = true;
  switch (search.knowledge) {
    case undefined:
      return undefined;
    case "proposals":
      return redirect({
        to: "/reviews",
        search: {
          query,
          state: searchEnum(PROPOSAL_STATE_VALUES, search.state),
          kind: searchEnum(["memory", "skill"], search.kind),
        },
        replace,
      });
    case "network":
      return redirect({ to: "/memory", search: { view: "graph" }, replace });
    case "timeline":
      return memoryUsage(search, search.q);
    case "conflicts":
      return redirect({ to: "/memory", search: { view: "conflicts", query }, replace });
    case "insights":
      return redirect({ to: "/usage", search: { view: "insights", days }, replace });
    default:
      return redirect({ to: "/overview", search: {}, replace });
  }
}
