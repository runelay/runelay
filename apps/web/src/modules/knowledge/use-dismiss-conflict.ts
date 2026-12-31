import type { KnowledgeConflict, Page } from "@runelay/shared";
import { type InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { conflictsKey } from "./api";

type Pages = InfiniteData<Page<KnowledgeConflict>>;
const mutationKey = ["knowledge", "dismiss-conflict"];

export function useDismissConflict({ item, other }: KnowledgeConflict) {
  const client = useQueryClient();
  const same = (row: KnowledgeConflict) => row.item.id === item.id && row.other.id === other.id;
  return useMutation({
    mutationKey,
    gcTime: 0,
    mutationFn: () =>
      api.post<{ dismissed: true }>("/knowledge/conflicts/dismiss", {
        itemId: item.id,
        revision: item.revision,
        targetId: other.id,
        targetRevision: other.revision,
      }),
    onMutate: async () => {
      await client.cancelQueries({ queryKey: conflictsKey });
      const lists = client.getQueriesData<Pages>({ queryKey: conflictsKey });
      client.setQueriesData<Pages>({ queryKey: conflictsKey }, (data) =>
        data?.pages.some((page) => page.items.some(same))
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                total: page.total - 1,
                items: page.items.filter((row) => !same(row)),
              })),
            }
          : data,
      );
      return lists;
    },
    onSuccess: () => toast(translate("knowledge.pairDismissed")),
    onError: (error, _input, lists) => {
      for (const [key, data] of lists ?? []) if (client.getQueryState(key)) client.setQueryData(key, data);
      toast(
        error instanceof ApiError && error.status === 409 ? translate("knowledge.stale") : translateError(error),
        "error",
      );
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) === 1) return client.invalidateQueries({ queryKey: conflictsKey });
    },
  });
}
