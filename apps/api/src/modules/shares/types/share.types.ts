import type { CreateShareInput, Result, ShareKind, ShareView } from "@runelay/shared";

export interface NewShareRow extends Omit<CreateShareInput, "validity"> {
  kind: ShareKind;
  itemId: string;
  creatorId: string;
  createdAt: string;
  expiresAt: string | null;
  contentHash: string | null;
}

export interface ShareViewRow extends Omit<ShareView, "oneTime" | "outdated"> {
  oneTime: 0 | 1;
  outdated: 0 | 1;
}

export interface OpenableShareRow {
  organizationId: string;
  kind: ShareKind;
  itemId: string;
  itemName: string;
  creatorId: string;
  accessHash: string;
  ciphertext: string;
  nonce: string;
  oneTime: 0 | 1;
  expiresAt: string | null;
}

export type ShareScope = {
  organizationId: string;
  kind: ShareKind;
  itemId: string;
  viewerId: string;
  seesAll: boolean;
};

export interface ShareableItem {
  id: string;
  name: string;
  editable: Result<null>;
  contentHash: () => Result<string | null>;
}
