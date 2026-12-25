import type { SecretView, UpdateSecretInput } from "@runelay/shared";
import { type QueryClient, type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { secretVaultsQuery } from "@/modules/secrets/api/secret-vaults.api";
import {
  createSecret,
  deleteSecret,
  SECRET_LISTS_KEY,
  SECRETS_KEY,
  type SecretListFilter,
  secretQuery,
  updateSecret,
} from "@/modules/secrets/api/secrets.api";
import {
  applySecretChange,
  countSecret,
  mapSecretPages,
  type SecretPages,
  vaultParam,
} from "@/modules/secrets/utils/secret-cache";

type Snapshot = [QueryKey, unknown][];

interface SecretChange {
  secret: SecretView;
  input: UpdateSecretInput;
}

const WRITE_KEY = [...SECRETS_KEY, "write"];

const filterOf = (key: QueryKey) => key[SECRET_LISTS_KEY.length] as SecretListFilter;

const snapshot = async (queryClient: QueryClient): Promise<Snapshot> => {
  await queryClient.cancelQueries({ queryKey: SECRETS_KEY });
  return queryClient.getQueriesData({ queryKey: SECRETS_KEY });
};

const changeLists = (
  queryClient: QueryClient,
  change: (secret: SecretView, filter: SecretListFilter) => SecretView | null,
) => {
  for (const [key, pages] of queryClient.getQueriesData<SecretPages>({ queryKey: SECRET_LISTS_KEY })) {
    if (pages)
      queryClient.setQueryData(
        key,
        mapSecretPages(pages, (secret) => change(secret, filterOf(key))),
      );
  }
};

export const isNameTaken = (error: unknown) => error instanceof ApiError && error.code === "ALREADY_EXISTS";

const errorText = (error: Error) => (isNameTaken(error) ? translate("secrets.form.nameTaken") : translateError(error));

export const useSecretActions = (secretId = "new") => {
  const queryClient = useQueryClient();
  const shared = { mutationKey: WRITE_KEY, scope: { id: `secret:${secretId}` }, gcTime: 0 };

  const rollback = (error: Error, change: SecretView | SecretChange, previous: Snapshot | undefined) => {
    for (const [key, data] of previous ?? []) queryClient.setQueryData(key, data);
    if (isNameTaken(error) && "input" in change && change.input.name) return;
    toast(errorText(error), "error");
  };

  const refresh = () => {
    if (queryClient.isMutating({ mutationKey: WRITE_KEY }) > 1) return;
    void queryClient.invalidateQueries({ queryKey: SECRETS_KEY });
    void queryClient.invalidateQueries({ queryKey: ["secret-requests"] });
  };

  const create = useMutation({
    ...shared,
    mutationFn: createSecret,
    onSuccess: (created) => {
      queryClient.setQueryData(secretQuery(created.id).queryKey, created);
      queryClient.setQueryData(
        secretVaultsQuery.queryKey,
        (view) => view && countSecret(view, created.vaultId ?? null, 1),
      );
      toast(translate("secrets.form.created"));
    },
    onError: (error) => {
      if (!isNameTaken(error)) toast(errorText(error), "error");
    },
    onSettled: refresh,
  });

  const update = useMutation({
    ...shared,
    mutationFn: ({ secret, input }: SecretChange) => updateSecret(secret.id, input),
    onMutate: async ({ secret, input }) => {
      const previous = await snapshot(queryClient);
      const vaults = queryClient.getQueryData(secretVaultsQuery.queryKey);
      const apply = (current: SecretView) => applySecretChange(current, input, vaults);
      queryClient.setQueryData(secretQuery(secret.id).queryKey, (current) => apply(current ?? secret));
      changeLists(queryClient, (current, { vault }) => {
        if (current.id !== secret.id) return current;
        const next = apply(current);
        return vault && vault !== vaultParam(next.vaultId) ? null : next;
      });
      if (input.vaultId !== undefined && vaults)
        queryClient.setQueryData(
          secretVaultsQuery.queryKey,
          countSecret(countSecret(vaults, secret.vaultId, -1), input.vaultId, 1),
        );
      return previous;
    },
    onSuccess: (saved, { input }) => {
      if (input.vaultId === undefined) {
        if (input.name || input.value || input.fields) toast(translate("secrets.form.saved"));
        return;
      }
      const vault = saved.vaultName ?? translate("secrets.vaults.personal");
      toast(translate("secrets.move.moved", { name: saved.name, vault }));
    },
    onError: rollback,
    onSettled: refresh,
  });

  const remove = useMutation({
    ...shared,
    mutationFn: (secret: SecretView) => deleteSecret(secret.id),
    onMutate: async (removed) => {
      const previous = await snapshot(queryClient);
      changeLists(queryClient, (secret) => (secret.id === removed.id ? null : secret));
      queryClient.setQueryData(secretVaultsQuery.queryKey, (view) => view && countSecret(view, removed.vaultId, -1));
      return previous;
    },
    onSuccess: (_data, removed) => {
      queryClient.removeQueries({ queryKey: secretQuery(removed.id).queryKey });
      toast(translate("secrets.deleted", { name: removed.name }));
    },
    onError: rollback,
    onSettled: refresh,
  });

  return { create, update, remove };
};
