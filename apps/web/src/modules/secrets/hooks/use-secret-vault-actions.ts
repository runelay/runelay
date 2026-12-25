import type { SecretVaultsView, SecretVaultView, UpdateSecretVaultInput } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  createSecretVault,
  deleteSecretVault,
  secretVaultsQuery,
  updateSecretVault,
} from "@/modules/secrets/api/secret-vaults.api";
import { SECRETS_KEY } from "@/modules/secrets/api/secrets.api";

interface VaultChange {
  id: string;
  input: UpdateSecretVaultInput;
}

const byName = (vaults: SecretVaultView[]) => vaults.toSorted((left, right) => left.name.localeCompare(right.name));

const errorText = (error: Error) =>
  error instanceof ApiError && error.code === "ALREADY_EXISTS"
    ? translate("secrets.vaults.nameTaken")
    : translateError(error);

export const useSecretVaultActions = () => {
  const queryClient = useQueryClient();
  const key = secretVaultsQuery.queryKey;

  const patch = async (
    change: (vaults: SecretVaultView[]) => SecretVaultView[],
  ): Promise<{ previous?: SecretVaultsView }> => {
    await queryClient.cancelQueries({ queryKey: key });
    const previous = queryClient.getQueryData(key);
    if (previous) queryClient.setQueryData(key, { ...previous, vaults: byName(change(previous.vaults)) });
    return { previous };
  };

  const rollback = (error: Error, _input: unknown, snapshot?: { previous?: SecretVaultsView }) => {
    if (snapshot?.previous) queryClient.setQueryData(key, snapshot.previous);
    toast(errorText(error), "error");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: SECRETS_KEY });

  const create = useMutation({
    mutationFn: createSecretVault,
    onSuccess: async (created) => {
      await patch((vaults) => [...vaults.filter(({ id }) => id !== created.id), created]);
      toast(translate("secrets.vaults.created", { name: created.name }));
    },
    onError: (error) => toast(errorText(error), "error"),
    onSettled: refresh,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: VaultChange) => updateSecretVault(id, input),
    onMutate: ({ id, input }) =>
      patch((vaults) => vaults.map((vault) => (vault.id === id ? { ...vault, ...input } : vault))),
    onSuccess: () => toast(translate("secrets.vaults.saved")),
    onError: rollback,
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (vault: SecretVaultView) => deleteSecretVault(vault.id),
    onMutate: (removed) => patch((vaults) => vaults.filter(({ id }) => id !== removed.id)),
    onSuccess: (_data, vault) => toast(translate("secrets.vaults.removed", { name: vault.name })),
    onError: rollback,
    onSettled: refresh,
  });

  return { create, update, remove };
};
