declare module "@tanstack/react-router" {
  interface HistoryState {
    memoryQuestion?: string;
  }
}

export const MEMORY_QUERY_LIMIT = 200;

export function questionDestination(intent: string, folder: string | null) {
  const text = intent.trim();
  const end = (text.codePointAt(MEMORY_QUERY_LIMIT - 1) ?? 0) > 0xffff ? MEMORY_QUERY_LIMIT - 1 : MEMORY_QUERY_LIMIT;
  return {
    to: "/memory" as const,
    search: { folder: folder ?? undefined },
    state: { memoryQuestion: text.slice(0, end).trimEnd() },
  };
}

export const memorySearch = <T extends object>(search: T & { query?: string }, question?: string) => ({
  ...search,
  query: search.query ?? question ?? "",
});

export const editMemorySearch = (value: string, question?: string) =>
  question === undefined
    ? { query: value || undefined, state: {} }
    : { query: undefined, state: { memoryQuestion: value || undefined } };
