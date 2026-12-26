import type { ProtectionChallengeAction } from "@runelay/shared";

export interface SessionCaller {
  userId: string;
  sessionId: string | null;
  unlockToken: string | null;
}

export interface ActiveSession extends SessionCaller {
  sessionId: string;
}

export type UnlockScope = "full" | "methods" | "setup" | "totp-enrollment" | "device-enrollment";

export type UnlockMethod = "totp" | "device" | "recovery" | "password" | "code";

export interface ProtectionRow {
  enabledAt: string | null;
  totpSealed: string | null;
  totpLastStep: number;
  pendingTotpSealed: string | null;
  pendingTotpSessionId: string | null;
  pendingTotpExpiresAt: string | null;
  failures: number;
  lockedUntil: string | null;
}

export interface SetupCodeRow {
  hash: string;
  attempts: number;
  createdAt: string;
  expiresAt: string;
}

export interface DeviceRow {
  id: string;
  publicKey: string;
}

export interface ChallengeRow {
  id: string;
  action: ProtectionChallengeAction;
  subjectId: string | null;
  fields: string;
  nonce: string;
}

export interface NewUnlock {
  scope: UnlockScope;
  method: UnlockMethod;
  deviceId?: string | null;
  recoveryHash?: string | null;
}
