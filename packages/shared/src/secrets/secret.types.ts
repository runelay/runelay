import type { z } from "zod";
import type { MemoryFolderColor } from "../memories/memory-folder.types";
import type {
  createAgentSecretSchema,
  createSecretSchema,
  createSecretVaultSchema,
  listSecretsSchema,
  readSecretSchema,
  SECRET_APPROVALS,
  SECRET_REQUEST_PURPOSES,
  SECRET_REQUEST_STATUSES,
  SECRET_TYPES,
  SECRET_VAULT_LEVELS,
  updateSecretSchema,
  updateSecretVaultSchema,
} from "./secret.schema";

export type SecretApproval = (typeof SECRET_APPROVALS)[number];
export type SecretRequestStatus = (typeof SECRET_REQUEST_STATUSES)[number];

export type SecretRequestPurpose = (typeof SECRET_REQUEST_PURPOSES)[number];
export type CreateSecretInput = z.infer<typeof createSecretSchema>;
export type CreateAgentSecretInput = z.infer<typeof createAgentSecretSchema>;
export type UpdateSecretInput = z.infer<typeof updateSecretSchema>;
export type ListSecretsQuery = z.infer<typeof listSecretsSchema>;
export type ReadSecretInput = z.infer<typeof readSecretSchema>;
export type SecretType = (typeof SECRET_TYPES)[number];
export type SecretVaultLevel = (typeof SECRET_VAULT_LEVELS)[number];
export type CreateSecretVaultInput = z.infer<typeof createSecretVaultSchema>;
export type UpdateSecretVaultInput = z.infer<typeof updateSecretVaultSchema>;

export interface SecretVaultAccessView {
  roleId: string;
  level: SecretVaultLevel;
}

export interface SecretVaultView {
  id: string;
  name: string;
  color: MemoryFolderColor;
  level: SecretVaultLevel;
  canManage: boolean;
  itemCount: number;
  access: SecretVaultAccessView[] | null;
}

export interface SecretVaultsView {
  personalCount: number;
  vaults: SecretVaultView[];
}

export interface SecretView {
  id: string;
  name: string;
  type: SecretType;
  fieldNames: string[] | null;
  site: string | null;
  vaultId: string | null;
  vaultName: string | null;
  level: SecretVaultLevel;
  apiKeyIds: string[];
  approval: SecretApproval;
  ownerId: string;
  receivedFrom: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SingleSecretValueView {
  name: string;
  value: string;
}

export interface SecretFieldsValueView {
  name: string;
  fields: Record<string, string>;
}

export type SecretValueView = SingleSecretValueView | SecretFieldsValueView;

export interface GrantedSecretView {
  name: string;
  vault: string;
  type: SecretType;
  fields: string[] | null;
  approval: SecretApproval;
  updatedAt: string;
}

export interface CreatedAgentSecretView {
  name: string;
  vault: string;
  type: SecretType;
}

export interface SecretRequestView {
  id: string;
  secretName: string;
  vaultName: string | null;
  destination?: string | null;
  destinationShared?: boolean;
  apiKeyId: string;
  apiKeyName: string | null;
  apiKeyStart?: string | null;
  organizationId: string;
  organizationName: string;
  approval: SecretApproval;
  purpose: SecretRequestPurpose;
  status: SecretRequestStatus;
  createdAt: string;
  decidedAt: string | null;
  expiresAt: string;
}
