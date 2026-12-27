import {
  type DeviceProofInput,
  fail,
  ok,
  PERSONAL_VAULT,
  type ProtectionChallengeField,
  type ProtectionChallengeView,
  type Result,
  type SecretRequestView,
} from "@runelay/shared";
import { transact } from "@/db/transact";
import { consumeChallenge, issueChallenge } from "@/modules/protection/services/challenge.service";
import { requireProtectedUnlock, requireUnlock } from "@/modules/protection/services/unlock.service";
import type { ActiveSession } from "@/modules/protection/types/protection.types";
import {
  SECRET_APPROVED_TTL_MS,
  SECRET_SHARE_APPROVED_TTL_MS,
  SECRET_SHARE_PANEL_ONLY_MESSAGE,
} from "@/modules/secrets/constants/secret-request.constants";
import {
  decideRequestRow,
  expireSecretRequests,
  findRequestView,
  listPendingRequests,
} from "@/modules/secrets/repositories/secret-request.repository";
import { notifySecretOwner } from "@/modules/secrets/services/secret-request-hub";

const nowIso = () => new Date().toISOString();

export const listSecretRequests = (ownerId: string): Result<{ items: SecretRequestView[] }> => {
  const items = listPendingRequests(ownerId, nowIso());
  return items.error ? items : ok({ items: items.data });
};

export const getSecretRequest = (ownerId: string, id: string): Result<SecretRequestView> => {
  const expired = expireSecretRequests(ownerId, nowIso());
  if (expired.error) return expired;
  const view = findRequestView(ownerId, id);
  if (view.error) return view;
  return view.data ? ok(view.data) : fail("APPROVAL_NOT_FOUND");
};

const approvalFields = (view: SecretRequestView): ProtectionChallengeField[] => [
  { name: "secret", value: view.secretName },
  { name: "vault", value: view.vaultName ?? PERSONAL_VAULT },
  { name: "key", value: view.apiKeyName ?? "" },
  { name: "keyPrefix", value: view.apiKeyStart ?? "" },
  { name: "mode", value: view.approval },
  ...(view.destination ? [{ name: "destination", value: view.destination }] : []),
];

const panelOnly = () => fail("FORBIDDEN", SECRET_SHARE_PANEL_ONLY_MESSAGE);

const decidable = ({ status, approval, purpose }: SecretRequestView) =>
  status === "pending" && (purpose === "share" || approval !== "never");

const approvedTtl = ({ approval, purpose }: SecretRequestView) =>
  purpose === "share" || approval === "never" ? SECRET_SHARE_APPROVED_TTL_MS : SECRET_APPROVED_TTL_MS[approval];

const decide = (
  ownerId: string,
  id: string,
  status: "approved" | "denied",
  confirm: (view: SecretRequestView) => Result<unknown>,
): Result<SecretRequestView> => {
  const current = getSecretRequest(ownerId, id);
  if (current.error) return current;
  const view = current.data;
  const { approval, expiresAt } = view;
  if (!decidable(view)) return fail("CONFLICT");
  const now = Date.now();
  const decided = transact(() => {
    const confirmed = confirm(view);
    if (confirmed.error) return confirmed;
    const written = decideRequestRow(ownerId, id, {
      status,
      approval,
      now: new Date(now).toISOString(),
      expiresAt: status === "approved" ? new Date(now + approvedTtl(view)).toISOString() : expiresAt,
    });
    if (written.error) return written;
    return written.data ? ok(null) : fail("CONFLICT");
  });
  if (decided.error) return decided;
  notifySecretOwner(ownerId);
  return getSecretRequest(ownerId, id);
};

export const approveSecretRequest = (
  caller: ActiveSession,
  id: string,
  proof: DeviceProofInput | null,
): Result<SecretRequestView> =>
  decide(caller.userId, id, "approved", (view) => {
    if (view.purpose === "share") return proof ? panelOnly() : requireProtectedUnlock(caller);
    return proof
      ? consumeChallenge(caller, proof, { action: "approve", subjectId: id, fields: approvalFields(view) })
      : requireUnlock(caller);
  });

export const denySecretRequest = (ownerId: string, id: string) => decide(ownerId, id, "denied", () => ok(null));

export const startApproval = (caller: ActiveSession, id: string): Result<ProtectionChallengeView> => {
  const view = getSecretRequest(caller.userId, id);
  if (view.error) return view;
  if (!decidable(view.data)) return fail("CONFLICT");
  if (view.data.purpose === "share") return panelOnly();
  return issueChallenge(caller, { action: "approve", subjectId: id, fields: approvalFields(view.data) });
};
