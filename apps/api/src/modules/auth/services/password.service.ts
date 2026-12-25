import { attempt, attemptSync, type ChangePasswordInput, fail, ok, type Result } from "@runelay/shared";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { transact } from "@/db/transact";
import { PASSWORD_MISSING_MESSAGE } from "@/modules/auth/constants/auth.constants";
import { findPasswordHash, replacePasswordHash } from "@/modules/protection/repositories/protection.repository";
import { deleteOtherSessionRows } from "@/modules/protection/repositories/session.repository";
import type { ActiveSession } from "@/modules/protection/types/protection.types";

export const changePassword = async (
  { userId, sessionId }: ActiveSession,
  { currentPassword, newPassword }: ChangePasswordInput,
): Promise<Result<{ signedOut: number }>> => {
  const stored = attemptSync(() => findPasswordHash(userId), "STORAGE_FAILED");
  if (stored.error) return stored;
  const hash = stored.data;
  if (!hash) return fail("CONFLICT", PASSWORD_MISSING_MESSAGE);
  const matches = await attempt(() => verifyPassword({ hash, password: currentPassword }), "INTERNAL");
  if (matches.error) return matches;
  if (!matches.data) return fail("PASSWORD_INCORRECT");
  const next = await attempt(() => hashPassword(newPassword), "INTERNAL");
  if (next.error) return next;
  return transact(() =>
    replacePasswordHash(userId, hash, next.data)
      ? ok({ signedOut: deleteOtherSessionRows(userId, sessionId) })
      : fail("PASSWORD_INCORRECT"),
  );
};
