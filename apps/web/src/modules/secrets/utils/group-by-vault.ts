import type { SecretView } from "@runelay/shared";

export interface SecretGroup {
  vaultId: string | null;
  vaultName: string | null;
  secrets: SecretView[];
}

export const groupByVault = (secrets: SecretView[]): SecretGroup[] => {
  const groups = new Map<string | null, SecretGroup>();
  for (const secret of secrets) {
    const { vaultId, vaultName } = secret;
    const group = groups.get(vaultId) ?? { vaultId, vaultName, secrets: [] };
    group.secrets.push(secret);
    groups.set(vaultId, group);
  }
  return [...groups.values()];
};
