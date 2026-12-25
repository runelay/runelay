import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { cancelShare, type ShareTarget, sharesQuery } from "@/modules/shares/api/shares.api";

export const useCancelShare = (target: ShareTarget) => {
  const queryClient = useQueryClient();
  const { queryKey } = sharesQuery(target);

  return useMutation({
    mutationFn: (shareId: string) =>
      cancelShare(target, shareId).catch((error) => {
        if (error instanceof ApiError && error.code === "SHARE_UNAVAILABLE") return null;
        throw error;
      }),
    onMutate: async (shareId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (shares) => shares?.filter(({ id }) => id !== shareId));
      return previous;
    },
    onSuccess: () => toast(translate("shares.list.cancelled")),
    onError: (error, _shareId, previous) => {
      queryClient.setQueryData(queryKey, previous);
      toast(translateError(error), "error");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};
