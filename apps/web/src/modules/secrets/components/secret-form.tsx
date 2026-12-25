import {
  DEFAULT_SECRET_APPROVAL,
  isMultiFieldSecretType,
  SECRET_VALUE_MAX,
  type SecretApproval,
  type SecretType,
  type SecretVaultView,
  type SecretView,
} from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import {
  type FieldDraft,
  fieldIssue,
  fieldPayload,
  initialFields,
  issueField,
} from "@/modules/secrets/utils/secret-fields";
import { finalSecretName, typedSecretName } from "@/modules/secrets/utils/secret-name";
import type { PickedApiKey } from "./api-key-picker";
import { CardCells } from "./card-cells";
import { CardPreview } from "./card-preview";
import { CellInput } from "./cell-input";
import { CellMessage } from "./cell-message";
import { SecretCell } from "./secret-cell";
import { SecretFieldsEditor } from "./secret-fields-editor";
import { SecretNameHero } from "./secret-name-hero";
import { SecretSettings } from "./secret-settings";
import { SecretValueCell } from "./secret-value-cell";

export interface SecretFormValues {
  name: string;
  value?: string;
  fields?: { name: string; value?: string }[];
  vaultId: string | null;
  apiKeyIds: string[];
  approval: SecretApproval;
}

interface SecretFormProps {
  id: string;
  type: SecretType;
  secret?: SecretView;
  fields?: FieldDraft[];
  vaultId?: string | null;
  vaults: SecretVaultView[];
  takenName?: string;
  onSubmit: (values: SecretFormValues) => void;
}

const VALUE_LABEL = {
  ssh: "secrets.detail.privateKey",
  note: "secrets.detail.noteText",
} as const;

const focusFirstError = (form: HTMLFormElement) =>
  requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());

export function SecretForm({
  id,
  type,
  secret,
  fields: pasted,
  vaultId = null,
  vaults,
  takenName,
  onSubmit,
}: SecretFormProps) {
  const t = useT();
  const nameId = useId();
  const { data: ownKeys } = useQuery(ownApiKeysQuery());
  const [name, setName] = useState(secret?.name ?? "");
  const [value, setValue] = useState("");
  const [fields, setFields] = useState(() => pasted ?? initialFields(type, secret));
  const [vault, setVault] = useState(secret ? secret.vaultId : vaultId);
  const [approval, setApproval] = useState<SecretApproval>(secret?.approval ?? DEFAULT_SECRET_APPROVAL);
  const [pickedKeys, setPickedKeys] = useState<PickedApiKey[]>(
    () => secret?.apiKeyIds.map((keyId) => ({ id: keyId, name: null })) ?? [],
  );
  const [submitted, setSubmitted] = useState(false);
  const multiple = isMultiFieldSecretType(type);
  const card = type === "card";
  const finalName = finalSecretName(name);
  const issue = multiple ? fieldIssue(fields) : null;
  const issueKey = issue && issueField(fields, issue);
  const issueText = issue && t(`secrets.form.issues.${issue}`);
  const extras = card ? fields.filter(({ preset }) => !preset) : fields;

  const nameError = () => {
    if (submitted && !finalName) return t("secrets.form.nameRequired");
    return takenName && finalName === takenName ? t("secrets.form.nameTaken") : undefined;
  };
  const valueIssue = () => {
    if (multiple) return undefined;
    if (value.length > SECRET_VALUE_MAX) return t("secrets.form.valueTooLong");
    return value || secret ? undefined : t("secrets.form.valueRequired");
  };
  const valueError = submitted || value.length > SECRET_VALUE_MAX ? valueIssue() : undefined;
  const errorFor = (key: string) => (submitted && issueText && issueKey === key ? issueText : undefined);

  const toggleKey = (apiKey: PickedApiKey, checked: boolean) =>
    setPickedKeys((current) => [...current.filter((item) => item.id !== apiKey.id), ...(checked ? [apiKey] : [])]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (!finalName || issue || valueIssue()) return focusFirstError(event.currentTarget);
    onSubmit({
      name: finalName,
      ...(multiple ? { fields: fieldPayload(fields, type) } : value && { value }),
      vaultId: vault,
      apiKeyIds: pickedKeys.map((apiKey) => apiKey.id),
      approval,
    });
  };

  const changeName = (next: string) => setName(typedSecretName(next));
  const editField = (key: string, next: string) =>
    setFields((current) => current.map((field) => (field.key === key ? { ...field, value: next } : field)));

  return (
    <form id={id} onSubmit={submit} noValidate autoComplete="off" className="flex flex-col gap-3">
      {card ? (
        <div className="contents">
          <CardPreview fields={fields} />
          <div className="rounded-xl bg-foreground/[0.04]">
            <SecretCell
              label={t("secrets.form.itemName")}
              htmlFor={nameId}
              invalid={Boolean(nameError())}
              message={<CellMessage text={nameError()} />}
              className="rounded-xl"
            >
              <CellInput
                id={nameId}
                value={name}
                onChange={(event) => changeName(event.target.value)}
                placeholder={t("secrets.form.cardNamePlaceholder")}
                aria-invalid={Boolean(nameError()) || undefined}
                autoCapitalize="none"
                autoFocus={!secret}
              />
            </SecretCell>
          </div>
        </div>
      ) : (
        <SecretNameHero type={type} value={name} error={nameError()} autoFocus={!secret} onChange={changeName} />
      )}
      {multiple ? (
        <SecretFieldsEditor
          type={type}
          value={extras}
          onChange={setFields}
          errorFor={errorFor}
          lead={card && <CardCells fields={fields} last={extras.length === 0} errorFor={errorFor} onEdit={editField} />}
        />
      ) : (
        <div className="rounded-xl bg-foreground/[0.04]">
          <SecretValueCell
            name={t(type === "ssh" || type === "note" ? VALUE_LABEL[type] : "secrets.form.value")}
            label={t(type === "ssh" || type === "note" ? VALUE_LABEL[type] : "secrets.form.value")}
            value={value}
            stored={Boolean(secret)}
            multiline={type !== "key"}
            mono={type === "ssh"}
            placeholder={type === "ssh" ? "-----BEGIN OPENSSH PRIVATE KEY-----" : undefined}
            error={valueError}
            className="rounded-xl"
            onChange={setValue}
          />
        </div>
      )}
      {submitted && issueText && !issueKey && (
        <p role="alert" className="px-3.5 text-xs text-destructive">
          {issueText}
        </p>
      )}
      <SecretSettings
        vaults={vaults}
        vaultId={vault}
        approval={approval}
        apiKeys={pickedKeys.map((picked) => ({
          id: picked.id,
          name: picked.name ?? ownKeys?.find((item) => item.id === picked.id)?.name ?? null,
        }))}
        onVaultChange={setVault}
        onApprovalChange={setApproval}
        onApiKeyToggle={toggleKey}
      />
    </form>
  );
}
