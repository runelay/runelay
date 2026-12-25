import type { CreateShareInput, ShareKind, ShareSettingsView, ShareView } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface ShareTarget {
  kind: ShareKind;
  id: string;
  name: string;
}

const COLLECTION: Record<ShareKind, string> = { secret: "secrets", memory: "memories", skill: "skills" };
const REFRESH_MS = 15_000;

const sharesPath = ({ kind, id }: ShareTarget) => `/${COLLECTION[kind]}/${encodeURIComponent(id)}/shares`;

export const sharesQuery = (target: ShareTarget) =>
  queryOptions({
    queryKey: [COLLECTION[target.kind], "shares", target.id],
    queryFn: () => api.get<ShareView[]>(sharesPath(target)),
    refetchInterval: REFRESH_MS,
  });

export const createShare = (target: ShareTarget, input: CreateShareInput) =>
  api.post<ShareView>(sharesPath(target), input);

export const cancelShare = (target: ShareTarget, shareId: string) =>
  api.delete<null>(`${sharesPath(target)}/${encodeURIComponent(shareId)}`);

export const shareSettingsQuery = queryOptions({
  queryKey: ["settings", "sharing"],
  queryFn: () => api.get<ShareSettingsView>("/settings/sharing"),
});

export const updateShareSettings = (input: { shareLinks: boolean }) =>
  api.patch<ShareSettingsView>("/settings/sharing", input);
