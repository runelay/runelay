import { z } from "zod";

export const UNLOCK_HEADER = "x-runelay-unlock-token";

export const PROTECTION_SIGNATURE_CONTEXT = "runelay-device-v1";

export const PROTECTION_METHODS = ["totp", "device"] as const;

export const SETUP_PROOFS = ["password", "email", "log"] as const;

export const PROTECTION_CHALLENGE_ACTIONS = ["unlock", "approve", "enroll"] as const;

export const RECOVERY_CODE_COUNT = 10;

const idSchema = z.string().trim().min(1).max(128);

const base64Schema = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, "Envie em base64");

export const totpCodeSchema = z
  .string()
  .transform((code) => code.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "O código tem 6 números"));

export const setupProofSchema = z.union([
  z.strictObject({ password: z.string().min(1).max(128) }),
  z.strictObject({
    code: z
      .string()
      .transform((code) => code.replace(/\s/g, ""))
      .pipe(z.string().regex(/^\d{8}$/, "O código tem 8 números")),
  }),
]);

export const deviceProofSchema = z.strictObject({ challengeId: idSchema, signature: base64Schema.max(256) });

export const unlockSchema = z.discriminatedUnion("method", [
  z.strictObject({ method: z.literal("totp"), code: totpCodeSchema }),
  z.strictObject({ method: z.literal("device"), ...deviceProofSchema.shape }),
]);

export const startTotpSchema = z.strictObject({ renew: z.boolean().default(false) });

export const confirmTotpSchema = z.strictObject({ code: totpCodeSchema });

export const recoverProtectionSchema = z.strictObject({ code: z.string().trim().min(1).max(64) });

export const createProtectionChallengeSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("unlock") }),
  z.strictObject({ action: z.literal("enroll") }),
  z.strictObject({ action: z.literal("approve"), requestId: idSchema }),
]);

export const addProtectionDeviceSchema = z.strictObject({
  ...deviceProofSchema.shape,
  name: z.string().trim().min(1).max(80),
  platform: z.string().trim().min(1).max(40),
  publicKey: base64Schema.max(128),
});

export const approveSecretRequestSchema = z.union([deviceProofSchema, z.strictObject({})]);

export const revealSecretSchema = z.strictObject({ field: z.string().min(1).max(64).optional() });
