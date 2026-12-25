import { fail, ok, type Result, type SecretRequestView } from "@runelay/shared";
import { SECRET_APPROVED_TTL_MS } from "@/modules/secrets/constants/secret-request.constants";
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

const decide = (ownerId: string, id: string, status: "approved" | "denied"): Result<SecretRequestView> => {
  const current = getSecretRequest(ownerId, id);
  if (current.error) return current;
  const { approval, expiresAt } = current.data;
  if (current.data.status !== "pending" || approval === "never") return fail("CONFLICT");
  const now = Date.now();
  const decided = decideRequestRow(ownerId, id, {
    status,
    approval,
    now: new Date(now).toISOString(),
    expiresAt: status === "approved" ? new Date(now + SECRET_APPROVED_TTL_MS[approval]).toISOString() : expiresAt,
  });
  if (decided.error) return decided;
  if (!decided.data) return fail("CONFLICT");
  notifySecretOwner(ownerId);
  return getSecretRequest(ownerId, id);
};

export const approveSecretRequest = (ownerId: string, id: string) => decide(ownerId, id, "approved");

export const denySecretRequest = (ownerId: string, id: string) => decide(ownerId, id, "denied");
