import { DEFAULT_SECRET_APPROVAL, type SecretApproval, type SecretType, type SecretView } from "@runelay/shared";
import type { PickedApiKey } from "@/modules/secrets/components/api-key-picker";
import { type FieldDraft, initialFields } from "./secret-fields";

export interface SecretDraft {
  name: string;
  value: string;
  fields: FieldDraft[];
  vaultId: string | null;
  approval: SecretApproval;
  apiKeys: PickedApiKey[];
}

export const newSecretDraft = (type: SecretType, vaultId: string | null, fields?: FieldDraft[]): SecretDraft => ({
  name: "",
  value: "",
  fields: fields ?? initialFields(type),
  vaultId,
  approval: DEFAULT_SECRET_APPROVAL,
  apiKeys: [],
});

export const storedSecretDraft = (secret: SecretView): SecretDraft => ({
  name: secret.name,
  value: "",
  fields: initialFields(secret.type, secret),
  vaultId: secret.vaultId,
  approval: secret.approval,
  apiKeys: secret.apiKeyIds.map((id) => ({ id, name: null })),
});

const contentOf = ({ name, value, fields, vaultId, approval, apiKeys }: SecretDraft) =>
  JSON.stringify([
    name,
    value,
    vaultId,
    approval,
    apiKeys.map(({ id }) => id).sort(),
    fields.filter((field) => field.name || field.value).map((field) => [field.name, field.value, field.stored]),
  ]);

export const isDraftChanged = (draft: SecretDraft, initial: SecretDraft) => contentOf(draft) !== contentOf(initial);
