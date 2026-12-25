import {
  type Page,
  PERSONAL_VAULT,
  type SecretVaultsView,
  type SecretView,
  type UpdateSecretInput,
} from "@runelay/shared";
import type { InfiniteData } from "@tanstack/react-query";

export type SecretPages = InfiniteData<Page<SecretView>, number>;

export const vaultParam = (vaultId: string | null) => vaultId ?? PERSONAL_VAULT;

export const mapSecretPages = (pages: SecretPages, change: (secret: SecretView) => SecretView | null): SecretPages => {
  const next = pages.pages.map((page) => page.items.map(change));
  const removed = next.flat().filter((secret) => secret === null).length;
  return {
    ...pages,
    pages: pages.pages.map((page, index) => ({
      ...page,
      items: (next[index] ?? []).filter((secret) => secret !== null),
      total: page.total - removed,
    })),
  };
};

export const applySecretChange = (
  secret: SecretView,
  { name, approval, apiKeyIds, vaultId }: UpdateSecretInput,
  vaults?: SecretVaultsView,
): SecretView => {
  const changed = {
    ...secret,
    ...(name !== undefined && { name }),
    ...(approval !== undefined && { approval }),
    ...(apiKeyIds !== undefined && { apiKeyIds }),
  };
  if (vaultId === undefined) return changed;
  const target = vaults?.vaults.find(({ id }) => id === vaultId);
  return { ...changed, vaultId, vaultName: target?.name ?? null, level: target?.level ?? "edit" };
};

export const countSecret = (view: SecretVaultsView, vaultId: string | null, delta: 1 | -1): SecretVaultsView =>
  vaultId === null
    ? { ...view, personalCount: view.personalCount + delta }
    : {
        ...view,
        vaults: view.vaults.map((vault) =>
          vault.id === vaultId ? { ...vault, itemCount: vault.itemCount + delta } : vault,
        ),
      };
