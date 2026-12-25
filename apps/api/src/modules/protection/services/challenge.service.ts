import { randomBytes } from "node:crypto";
import {
  type DeviceProofInput,
  fail,
  ok,
  type ProtectionChallengeAction,
  type ProtectionChallengeField,
  type ProtectionChallengeView,
  type Result,
} from "@runelay/shared";
import { env } from "@/config/env";
import { transact } from "@/db/transact";
import { CHALLENGE_TTL_MS } from "@/modules/protection/constants/protection.constants";
import {
  findLiveChallenge,
  insertChallenge,
  listDeviceKeys,
  touchDevice,
  useChallenge,
} from "@/modules/protection/repositories/device.repository";
import type { ActiveSession } from "@/modules/protection/types/protection.types";
import { isSignedBy, signedBytes } from "@/modules/protection/utils/device-signature";

interface ChallengeSubject {
  action: ProtectionChallengeAction;
  subjectId?: string;
  fields?: ProtectionChallengeField[];
}

const ownOrigin = () => new URL(env.PUBLIC_URL).origin;

export const issueChallenge = (
  { userId, sessionId }: ActiveSession,
  { action, subjectId, fields = [] }: ChallengeSubject,
): Result<ProtectionChallengeView> =>
  transact(() => {
    const now = Date.now();
    const id = crypto.randomUUID();
    const nonce = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now + CHALLENGE_TTL_MS).toISOString();
    const row = { id, action, subjectId: subjectId ?? null, fields: JSON.stringify(fields), nonce };
    insertChallenge(userId, sessionId, row, new Date(now).toISOString(), expiresAt);
    return ok({ id, origin: ownOrigin(), userId, nonce, action, fields, expiresAt });
  });

export const consumeChallenge = (
  { userId, sessionId }: ActiveSession,
  { challengeId, signature }: DeviceProofInput,
  { action, subjectId, fields = [] }: ChallengeSubject,
  enrollingKey?: string,
): Result<string | null> => {
  const now = new Date().toISOString();
  const challenge = findLiveChallenge(userId, sessionId, challengeId, now);
  if (!challenge || challenge.action !== action || challenge.subjectId !== (subjectId ?? null))
    return fail("PROTECTION_PROOF_INVALID");
  if (challenge.fields !== JSON.stringify(fields)) return fail("PROTECTION_PROOF_INVALID");
  const message = signedBytes({ origin: ownOrigin(), userId, id: challengeId, nonce: challenge.nonce, action, fields });
  const candidates = enrollingKey ? [{ id: null, publicKey: enrollingKey }] : listDeviceKeys(userId);
  const signer = candidates.find(({ publicKey }) => isSignedBy(publicKey, message, signature));
  if (!signer || !useChallenge(challengeId, now)) return fail("PROTECTION_PROOF_INVALID");
  if (signer.id) touchDevice(signer.id, now);
  return ok(signer.id);
};
