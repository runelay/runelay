import type { SharePayload, ShareValidity } from "@runelay/shared";
import { sealShare, shareLink } from "@runelay/shared/share-crypto";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  cancelShare,
  createShare,
  type ShareTarget,
  shareSettingsQuery,
  sharesQuery,
} from "@/modules/shares/api/shares.api";

export interface ReadyLink {
  id: string;
  url: string;
}

interface ShareOptions {
  validity: ShareValidity;
  oneTime: boolean;
}

const GIVEN_UP = ["UNLOCK_REQUIRED", "PROTECTION_REQUIRED"];

export const useCreateShare = (target: ShareTarget, read: () => Promise<SharePayload>) => {
  const queryClient = useQueryClient();
  const attempt = useRef(0);
  const [creating, setCreating] = useState(false);
  const [link, setLink] = useState<ReadyLink | null>(null);
  const { queryKey } = sharesQuery(target);

  const reset = () => {
    attempt.current += 1;
    setCreating(false);
    setLink(null);
  };

  const fail = (error: unknown) => {
    if (error instanceof ApiError && GIVEN_UP.includes(error.code)) return;
    toast(translateError(error instanceof ApiError ? error : null), "error");
    void queryClient.invalidateQueries({ queryKey: queryKey.slice(0, 1) });
    void queryClient.invalidateQueries({ queryKey: shareSettingsQuery.queryKey });
  };

  const create = async (options: ShareOptions) => {
    attempt.current += 1;
    const current = attempt.current;
    setCreating(true);
    try {
      const { key, ...sealed } = await sealShare(target.kind, await read());
      if (current !== attempt.current) return;
      const created = await createShare(target, { ...sealed, ...options });
      if (current !== attempt.current) {
        await cancelShare(target, created.id);
        return;
      }
      queryClient.setQueryData(queryKey, (shares) => [created, ...(shares ?? [])]);
      setLink({ id: created.id, url: shareLink(window.location.origin, { id: created.id, key }) });
      setCreating(false);
    } catch (error) {
      if (current !== attempt.current) return;
      setCreating(false);
      fail(error);
    } finally {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  return { link, creating, create, reset };
};
