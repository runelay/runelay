import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { TABLE_BODY, TABLE_FRAME } from "@/components/ui/data/table-surface";
import { UI_SPRING } from "@/components/ui/display/spring";
import { cn } from "@/lib/utils";
import { KnowledgePageEnd, useKnowledgePages } from "./knowledge-pages";
import { LibraryRowsSkeleton } from "./library-rows";
import type { Params } from "./model";
import { Notice } from "./notice";

interface Props<T> {
  path: string;
  filters?: Params;
  empty: ReactNode;
  flush?: boolean;
  keepFor?: number;
  identify: (item: T) => string | number;
  children: (item: T) => ReactNode;
}

interface ListProps<T> extends Pick<Props<T>, "identify" | "children" | "flush"> {
  query: ReturnType<typeof useKnowledgePages<T>>;
  head?: ReactNode;
}

export function Records<T>({ path, filters = {}, empty, flush, keepFor, identify, children }: Props<T>) {
  const query = useKnowledgePages<T>(path, filters, keepFor);
  if (query.isPending) return <LibraryRowsSkeleton />;
  if (!query.data || (query.isError && !query.isFetchNextPageError)) return <Notice query={query} />;
  if (!query.data.pages.some((page) => page.items.length))
    return typeof empty === "string" ? (
      <p role="status" className="py-3 text-[13px] text-muted-foreground">
        {empty}
      </p>
    ) : (
      empty
    );
  return (
    <RecordList query={query} identify={identify} flush={flush}>
      {children}
    </RecordList>
  );
}

export function RecordList<T>({ query, head, identify, flush, children }: ListProps<T>) {
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="grid min-w-0">
      <div className={TABLE_FRAME}>
        {head}
        <ul className={TABLE_BODY}>
          <AnimatePresence initial={false}>
            {rows.map((row) => (
              <m.li
                key={identify(row)}
                layout="position"
                layoutDependency={query.data}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={UI_SPRING}
                className={cn(
                  "list-row-lazy min-w-0 [overflow-wrap:anywhere]",
                  !flush && "grid gap-2 rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-muted/50",
                )}
              >
                {children(row)}
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
      <KnowledgePageEnd key={query.data?.pages.length} query={query} />
    </div>
  );
}
