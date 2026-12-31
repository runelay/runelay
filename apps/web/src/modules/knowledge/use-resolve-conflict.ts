import type { KnowledgeConflictIds, KnowledgeConflictSide } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { conflictFilters, type ConflictSearch } from "./conflict-search";

const PAIR_PATH = "/knowledge/conflicts/pair";

export const pairPath = ({ itemId, otherId }: KnowledgeConflictIds, search: ConflictSearch) => {
  const params = new URLSearchParams({ itemId, otherId });
  for (const [key, value] of Object.entries(conflictFilters(search))) if (value) params.set(key, value);
  return `${PAIR_PATH}?${params}`;
};

export interface ConflictOutcome {
  keep: KnowledgeConflictSide;
  drop: KnowledgeConflictSide;
  body?: string;
}

export function useResolveConflict(onResolved: () => Promise<unknown>) {
  const client = useQueryClient();
  const refresh = (withPair: boolean) =>
    client.invalidateQueries({
      predicate: ({ queryKey: [scope, path] }) =>
        scope === "memories" || (scope === "knowledge" && (withPair || !String(path).startsWith(PAIR_PATH))),
    });
  return useMutation({
    gcTime: 0,
    mutationFn: ({ keep, drop, body }: ConflictOutcome) =>
      api.post<{ resolved: true }>("/knowledge/conflicts/resolve", {
        keepId: keep.id,
        keepRevision: keep.revision,
        dropId: drop.id,
        dropRevision: drop.revision,
        body,
      }),
    onSuccess: async (_data, { body }) => {
      toast(translate(body === undefined ? "knowledge.pairKept" : "knowledge.pairMerged"));
      void refresh(false);
      await onResolved();
    },
    onError: (error) => {
      const stale = error instanceof ApiError && error.code === "VERSION_CONFLICT";
      toast(stale ? translate("knowledge.stale") : translateError(error), "error");
      void refresh(true);
    },
  });
}
