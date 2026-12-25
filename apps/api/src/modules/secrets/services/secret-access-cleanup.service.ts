import { attemptSync, ok, type Result } from "@runelay/shared";
import { expireUnreadableRequests } from "@/modules/secrets/repositories/secret-request.repository";
import { notifySecretOwners } from "@/modules/secrets/services/secret-request-hub";
import { deleteDeadShares } from "@/modules/shares/repositories/share.repository";

export const dropLostSecretAccess = (organizationId: string): Result<null> => {
  const owners = expireUnreadableRequests(organizationId);
  if (owners.error) return owners;
  notifySecretOwners(owners.data);
  const shares = attemptSync(() => deleteDeadShares(organizationId), "STORAGE_FAILED");
  return shares.error ? shares : ok(null);
};
