import type { z } from "zod";
import type {
  addProtectionDeviceSchema,
  createProtectionChallengeSchema,
  deviceProofSchema,
  PROTECTION_CHALLENGE_ACTIONS,
  PROTECTION_METHODS,
  revealSecretSchema,
  SETUP_PROOFS,
  setupProofSchema,
  startTotpSchema,
  unlockSchema,
} from "./protection.schema";

export type ProtectionMethod = (typeof PROTECTION_METHODS)[number];
export type SetupProof = (typeof SETUP_PROOFS)[number];
export type ProtectionChallengeAction = (typeof PROTECTION_CHALLENGE_ACTIONS)[number];
export type SetupProofInput = z.infer<typeof setupProofSchema>;
export type StartTotpInput = z.infer<typeof startTotpSchema>;
export type DeviceProofInput = z.infer<typeof deviceProofSchema>;
export type UnlockInput = z.infer<typeof unlockSchema>;
export type CreateProtectionChallengeInput = z.infer<typeof createProtectionChallengeSchema>;
export type AddProtectionDeviceInput = z.infer<typeof addProtectionDeviceSchema>;
export type RevealSecretInput = z.infer<typeof revealSecretSchema>;

export interface ProtectionDeviceView {
  id: string;
  name: string;
  platform: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ProtectionView {
  enabledAt: string | null;
  hasPassword: boolean;
  methods: ProtectionMethod[];
  devices: ProtectionDeviceView[];
  recoveryLeft: number;
  setupProof: SetupProof;
  lockedUntil: string | null;
}

export interface ProtectionTokenView {
  token: string;
  expiresAt: string;
}

export interface TotpSetupView {
  secret: string;
  uri: string;
  expiresAt: string;
}

export interface ProtectionMethodAddedView {
  protection: ProtectionView;
  recoveryCodes: string[] | null;
  unlock: ProtectionTokenView | null;
}

export interface RecoveryCodesView {
  recoveryCodes: string[];
}

export interface ProtectionChallengeField {
  name: string;
  value: string;
}

export interface ProtectionChallengeView {
  id: string;
  origin: string;
  userId: string;
  nonce: string;
  action: ProtectionChallengeAction;
  fields: ProtectionChallengeField[];
  expiresAt: string;
}

export interface AccountSessionView {
  id: string;
  current: boolean;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

export type RevealedSecretView = { value: string } | { fields: { name: string; value: string }[] };
