import { canShare } from "@runelay/shared/share-crypto";
import { useQuery } from "@tanstack/react-query";
import { shareSettingsQuery } from "@/modules/shares/api/shares.api";

export const useCanShare = (allowed: boolean) => {
  const { data: settings } = useQuery(shareSettingsQuery);
  return allowed && canShare() && settings?.shareLinks !== false;
};
