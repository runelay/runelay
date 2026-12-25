import type {
  CreateSecretVaultInput,
  SecretVaultsView,
  SecretVaultView,
  UpdateSecretVaultInput,
} from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { SECRETS_KEY } from "./secrets.api";

const vaultPath = (id: string) => `/secrets/vaults/${encodeURIComponent(id)}`;

export const secretVaultsQuery = queryOptions({
  queryKey: [...SECRETS_KEY, "vaults"],
  queryFn: () => api.get<SecretVaultsView>("/secrets/vaults"),
});

export const createSecretVault = (input: CreateSecretVaultInput) => api.post<SecretVaultView>("/secrets/vaults", input);

export const updateSecretVault = (id: string, input: UpdateSecretVaultInput) =>
  api.patch<SecretVaultView>(vaultPath(id), input);

export const deleteSecretVault = (id: string) => api.delete<null>(vaultPath(id));
