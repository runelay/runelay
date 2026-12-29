import type {
  GrantedSecretView,
  ReadSecretInput,
  Result,
  SecretApproval,
  SecretRequestPurpose,
  SecretRequestView,
  SecretView,
} from "@runelay/shared";

export interface SecretViewRow extends Omit<SecretView, "apiKeyIds" | "fieldNames"> {
  apiKeyIds: string;
  fieldNames: string | null;
}

export type SecretFieldPair = [name: string, value: string];

export interface SecretGrantRow {
  id: string;
  sealed: string;
  approval: SecretApproval;
  fieldNames: string | null;
  vaultName: string | null;
}

export interface SecretGrant extends Omit<SecretGrantRow, "fieldNames"> {
  fieldNames: string[] | null;
}

export interface GrantedSecretRow extends Omit<GrantedSecretView, "fields"> {
  fields: string | null;
}

export interface SecretRequestRow extends Omit<SecretRequestView, "destinationShared"> {
  destinationShared: number | null;
}

export interface SecretRequestKey {
  organizationId: string;
  secretId: string;
  apiKeyId: string;
  ownerId: string;
  destination: string | null;
  destinationShared: boolean;
  purpose: SecretRequestPurpose;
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

export interface UnapprovedSecret {
  name: string;
  key: SecretRequestKey;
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
  refs: ReadSecretInput[];
  singleValue?: boolean;
  destination?: string | null;
  destinationShared?: boolean;
  purpose?: SecretRequestPurpose;
  wait: SecretWait;
  recheck?: () => Result<null>;
}

export interface NewSecretRow {
  id: string;
  sealed: string;
  name: string;
  type: SecretView["type"];
  fieldNames: string[] | null;
  site: string | null;
  vaultId: string | null;
  ownerId: string;
  apiKeyIds: string[];
  approval: SecretApproval;
  receivedFrom?: string;
}

export interface SecretRowPatch {
  name?: string;
  sealed?: string;
  contentChanged?: boolean;
  fieldNames?: string[] | null;
  site?: string | null;
  approval?: SecretApproval;
  apiKeyIds?: string[];
  move?: { vaultId: string | null; ownerId: string };
  touch: boolean;
  drop: "all" | string[];
}
