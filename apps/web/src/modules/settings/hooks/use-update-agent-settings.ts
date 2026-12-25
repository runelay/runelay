import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { agentSettingsQuery, updateAgentSettings } from "@/modules/settings/api/agent-settings.api";

export const useUpdateAgentSettings = () => {
  const queryClient = useQueryClient();
  const { queryKey } = agentSettingsQuery;

  return useMutation({
    mutationFn: updateAgentSettings,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      if (previous) queryClient.setQueryData(queryKey, { ...previous, ...input });
      return previous;
    },
    onError: (error, _input, previous) => {
      if (previous) queryClient.setQueryData(queryKey, previous);
      toast(translateError(error), "error");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};
