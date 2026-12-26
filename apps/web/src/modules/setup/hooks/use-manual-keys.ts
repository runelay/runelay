import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { apiKeysQuery, createApiKey } from "@/modules/api-keys/api/api-keys.api";
import { setRecentKey } from "@/modules/api-keys/stores/recent-key.store";
import type { ManualKeyRequest } from "@/modules/setup/types/setup.types";
import { singleFlight } from "@/modules/setup/utils/single-flight";

const without = (list: string[], client: string) => list.filter((current) => current !== client);

export const useManualKeys = () => {
  const queryClient = useQueryClient();
  const [issue] = useState(() => singleFlight((name: string) => createApiKey({ name })));
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);

  const create = useMutation({
    mutationFn: ({ client, name }: ManualKeyRequest) => issue(client, name),
    onMutate: ({ client }) => {
      setPending((current) => [...without(current, client), client]);
      setFailed((current) => without(current, client));
    },
    onSuccess: ({ key }, { client }) => {
      setKeys((current) => ({ ...current, [client]: key }));
      setRecentKey(key);
      return queryClient.invalidateQueries({ queryKey: apiKeysQuery.queryKey });
    },
    onError: (error, { client }) => {
      setFailed((current) => [...without(current, client), client]);
      toast(translateError(error), "error");
    },
    onSettled: (_created, _error, { client }) => setPending((current) => without(current, client)),
  });

  return {
    keyOf: (client: string) => keys[client] ?? null,
    pendingOf: (client: string) => pending.includes(client),
    failedOf: (client: string) => failed.includes(client),
    generate: (request: ManualKeyRequest) => create.mutate(request),
  };
};

export type ManualKeys = ReturnType<typeof useManualKeys>;
