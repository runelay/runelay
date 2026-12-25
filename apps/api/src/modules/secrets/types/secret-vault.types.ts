import type { CreateSecretVaultInput, SecretVaultView, UpdateSecretVaultInput } from "@runelay/shared";

export interface SecretVaultRow extends Omit<SecretVaultView, "canManage" | "access"> {
  access: string;
}

export interface NewSecretVaultRow extends CreateSecretVaultInput {
  id: string;
  createdBy: string;
}

export type SecretVaultPatch = UpdateSecretVaultInput;
