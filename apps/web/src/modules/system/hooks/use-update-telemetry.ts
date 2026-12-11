import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { telemetryQuery, updateTelemetry } from "@/modules/system/api/system.api";

export const useUpdateTelemetry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateTelemetry,
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey: telemetryQuery.queryKey });
      const previous = queryClient.getQueryData(telemetryQuery.queryKey);
      if (previous) queryClient.setQueryData(telemetryQuery.queryKey, { ...previous, enabled });
      return previous;
    },
    onSuccess: (view) => queryClient.setQueryData(telemetryQuery.queryKey, view),
    onError: (error, _enabled, previous) => {
      if (previous) queryClient.setQueryData(telemetryQuery.queryKey, previous);
      toast(translateError(error), "error");
    },
  });
};
