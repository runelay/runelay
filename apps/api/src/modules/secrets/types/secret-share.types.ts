import type { CreateSecretShareInput, SecretShareView } from "@runelay/shared";

export interface NewShareRow extends Omit<CreateSecretShareInput, "validity"> {
  secretId: string;
  creatorId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ShareViewRow extends Omit<SecretShareView, "oneTime" | "outdated"> {
  oneTime: 0 | 1;
  outdated: 0 | 1;
}

export interface OpenableShareRow {
  organizationId: string;
  secretId: string;
  secretName: string;
  creatorId: string;
  accessHash: string;
  ciphertext: string;
  nonce: string;
  oneTime: 0 | 1;
  expiresAt: string;
}

export type ShareScope = {
  organizationId: string;
  secretId: string;
  viewerId: string;
  seesAll: boolean;
};
