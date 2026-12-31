import type { KnowledgeCapabilities, KnowledgeCounts, KnowledgeDetail, KnowledgeRef } from "@runelay/shared";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { teamQuery } from "@/modules/teams/api/teams.api";
import { detailPath } from "./model";

export const read = <T>(path: string) =>
  queryOptions({
    queryKey: ["knowledge", path],
    queryFn: ({ signal }) => api.get<T>(path, signal),
    staleTime: 0,
    gcTime: 0,
  });
export const capabilities = {
  ...read<KnowledgeCapabilities>("/knowledge/capabilities"),
  staleTime: 30_000,
  gcTime: 60_000,
};
export const knowledgeCounts = {
  ...read<KnowledgeCounts>("/knowledge/counts"),
  staleTime: 60_000,
  gcTime: 300_000,
};
export const conflictsKey = ["knowledge", "/knowledge/conflicts"];
export function useCapabilities() {
  const query = useQuery(capabilities);
  return query.isError ? undefined : query.data;
}
export function useItem(kind: KnowledgeRef["kind"], slug: string, enabled = true) {
  return useQuery({ ...read<KnowledgeDetail>(detailPath(kind, slug)), enabled: enabled && !!slug });
}
export function usePersonName(id: string | null) {
  const t = useT();
  const team = useQuery({ ...teamQuery({ query: "", status: "member" }), enabled: !!id, staleTime: 60_000 });
  if (!id) return undefined;
  const person = team.data?.find((entry) => entry.kind === "member" && entry.userId === id);
  if (person?.kind === "member") return person.name;
  return team.isPending ? "…" : t("knowledge.unnamed");
}
export function useChange<T, V = void>(mutationFn: (input: V) => Promise<T>, onSuccess?: (value: T) => void) {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all(["knowledge", "memories", "skills"].map((key) => client.invalidateQueries({ queryKey: [key] })));
  return useMutation({
    mutationFn,
    gcTime: 0,
    onSuccess: (data) => {
      onSuccess?.(data);
      toast(translate("knowledge.saved"));
      return refresh();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        toast(translate("knowledge.stale"), "error");
        void refresh();
      } else toast(translateError(error), "error");
    },
  });
}
