import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { shareSettingsQuery, updateShareSettings } from "@/modules/shares/api/shares.api";

export const useUpdateShareSettings = () => {
  const queryClient = useQueryClient();
  const { queryKey } = shareSettingsQuery;

  return useMutation({
    mutationFn: updateShareSettings,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      if (previous) queryClient.setQueryData(queryKey, { ...previous, ...input });
      return previous;
    },
    onError: (error, _input, previous) => {
      if (previous) queryClient.setQueryData(queryKey, previous);
      if (error instanceof ApiError && error.code === "UNLOCK_REQUIRED") return;
      toast(translateError(error), "error");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};
