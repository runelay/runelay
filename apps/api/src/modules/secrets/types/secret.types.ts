import type { Result, SecretApproval, SecretView } from "@runelay/shared";

export interface SecretViewRow extends Omit<SecretView, "apiKeyIds"> {
  apiKeyIds: string;
}

export interface SecretGrantRow {
  id: string;
  approval: SecretApproval;
}

export interface SecretRequestKey {
  organizationId: string;
  secretId: string;
  apiKeyId: string;
  ownerId: string;
}

export interface SecretWaitOptions {
  budgetMs?: number;
  pollMs?: number;
  signal?: AbortSignal;
  acquireSlot?: () => Result<() => void>;
}

export interface SecretWait {
  enter: () => (() => void) | null;
  pause: () => Promise<boolean>;
}

export interface PendingSecret {
  name: string;
  requestId: string;
}

export interface SecretAccess {
  pending: PendingSecret[];
  consumable: SecretRequestKey[];
  checkedAt: string;
}

export interface SecretReadInput {
  organizationId: string;
  apiKeyId: string;
  names: string[];
  wait: SecretWait;
  recheck?: () => Result<null>;
}

export interface SealedSecretRow {
  id: string;
  sealed: string;
}

export interface NewSecretRow extends SealedSecretRow {
  name: string;
  ownerId: string;
  apiKeyIds: string[];
  approval: SecretApproval;
}

export interface SecretRowPatch {
  name?: string;
  sealed?: string;
  apiKeyIds?: string[];
  approval?: SecretApproval;
  dropRequests: boolean;
}
