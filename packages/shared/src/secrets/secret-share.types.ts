import type { z } from "zod";
import type {
  createSecretShareSchema,
  openSecretShareSchema,
  SHARE_VALIDITIES,
  sharePayloadSchema,
  updateShareSettingsSchema,
} from "./secret-share.schema";

export type ShareValidity = (typeof SHARE_VALIDITIES)[number];
export type CreateSecretShareInput = z.infer<typeof createSecretShareSchema>;
export type OpenSecretShareInput = z.infer<typeof openSecretShareSchema>;
export type UpdateShareSettingsInput = z.infer<typeof updateShareSettingsSchema>;
export type SharePayload = z.infer<typeof sharePayloadSchema>;

export interface SecretShareView {
  id: string;
  creatorId: string;
  creatorName: string | null;
  oneTime: boolean;
  status: "active" | "used";
  outdated: boolean;
  createdAt: string;
  expiresAt: string;
  openedAt: string | null;
}

export interface OpenedShareView {
  oneTime: boolean;
  expiresAt: string;
  sealed: { ciphertext: string; nonce: string } | null;
}

export interface ShareSettingsView {
  secretLinks: boolean;
  canManage: boolean;
}
