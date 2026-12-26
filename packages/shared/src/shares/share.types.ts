import type { z } from "zod";
import type {
  createShareSchema,
  importShareSchema,
  openedShareSchema,
  SHARE_KINDS,
  SHARE_PAYLOADS,
  SHARE_VALIDITIES,
  updateShareSettingsSchema,
} from "./share.schema";

export type ShareKind = (typeof SHARE_KINDS)[number];
export type ShareValidity = (typeof SHARE_VALIDITIES)[number];
export type CreateShareInput = z.infer<typeof createShareSchema>;
export type ImportShareInput = z.infer<typeof importShareSchema>;
export type OpenedShareView = z.infer<typeof openedShareSchema>;
export type UpdateShareSettingsInput = z.infer<typeof updateShareSettingsSchema>;
export type SharePayload<Kind extends ShareKind = ShareKind> = z.infer<(typeof SHARE_PAYLOADS)[Kind]>;

export interface ShareView {
  id: string;
  creatorId: string;
  creatorName: string | null;
  oneTime: boolean;
  status: "active" | "used";
  outdated: boolean;
  createdAt: string;
  expiresAt: string | null;
  openedAt: string | null;
}

export interface ShareSettingsView {
  shareLinks: boolean;
  canManage: boolean;
}

export interface AgentShareView {
  url: string;
  kind: Exclude<ShareKind, "secret">;
  name: string;
  oneTime: boolean;
  expiresAt: string | null;
}
