import {
  type CreateSecretInput,
  DEFAULT_SECRET_APPROVAL,
  isMultiFieldSecretType,
  SECRET_APPROVALS,
  SECRET_VALUE_MAX,
  type SecretApproval,
  type SecretType,
  type SecretVaultView,
  type SecretView,
} from "@runelay/shared";
import { type FormEvent, useState } from "react";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { type FieldDraft, fieldIssue, fieldPayload, initialFields } from "@/modules/secrets/utils/secret-fields";
import { finalSecretName, typedSecretName } from "@/modules/secrets/utils/secret-name";
import { ApiKeyPicker, type PickedApiKey } from "./api-key-picker";
import { SecretApprovalTile } from "./secret-approval-tile";
import { SecretFieldsEditor } from "./secret-fields-editor";
import { SecretValueInput } from "./secret-value-input";
import { SecretVaultPicker } from "./secret-vault-picker";

export interface SecretFormValues extends Pick<CreateSecretInput, "name" | "vaultId" | "apiKeyIds" | "approval"> {
  value?: string;
  fields?: { name: string; value?: string }[];
}

interface SecretFormProps {
  id: string;
  type: SecretType;
  secret?: SecretView;
  fields?: FieldDraft[];
  vaultId?: string | null;
  vaults?: SecretVaultView[];
  onSubmit: (values: SecretFormValues) => void;
}

const VALUE_LABEL = {
  ssh: "secrets.detail.privateKey",
  note: "secrets.detail.noteText",
} as const;

export function SecretForm({ id, type, secret, fields: pasted, vaultId = null, vaults, onSubmit }: SecretFormProps) {
  const t = useT();
  const [name, setName] = useState(secret?.name ?? "");
  const [value, setValue] = useState("");
  const [fields, setFields] = useState(() => pasted ?? initialFields(type, secret));
  const [vault, setVault] = useState(vaultId);
  const [pickedKeys, setPickedKeys] = useState<PickedApiKey[]>([]);
  const [approval, setApproval] = useState<SecretApproval>(DEFAULT_SECRET_APPROVAL);
  const [submitted, setSubmitted] = useState(false);
  const multiple = isMultiFieldSecretType(type);
  const issue = multiple ? fieldIssue(fields) : null;
  const nameError = finalSecretName(name) ? undefined : t("secrets.form.nameRequired");
  const valueError = () => {
    if (multiple) return undefined;
    if (value.length > SECRET_VALUE_MAX) return t("secrets.form.valueTooLong");
    return value || secret ? undefined : t("secrets.form.valueRequired");
  };
  const valueLabel = t(type === "ssh" || type === "note" ? VALUE_LABEL[type] : "secrets.form.value");
  const shownValueError = submitted || value.length > SECRET_VALUE_MAX ? valueError() : undefined;
  const placeholder = secret ? t("secrets.form.keepValue") : undefined;

  const toggleKey = (apiKey: PickedApiKey, checked: boolean) =>
    setPickedKeys((current) => [...current.filter((item) => item.id !== apiKey.id), ...(checked ? [apiKey] : [])]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (nameError || issue || valueError()) return;
    onSubmit({
      name: finalSecretName(name),
      ...(multiple ? { fields: fieldPayload(fields, type) } : value && { value }),
      vaultId: vault,
      apiKeyIds: pickedKeys.map((apiKey) => apiKey.id),
      approval,
    });
  };

  return (
    <form id={id} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field
        label={t("secrets.form.name")}
        hint={t(secret ? "secrets.form.renameHint" : "secrets.form.nameHint")}
        error={submitted ? nameError : undefined}
      >
        <Input
          value={name}
          onChange={(event) => setName(typedSecretName(event.target.value))}
          placeholder={t("secrets.form.namePlaceholder")}
          aria-invalid={submitted && Boolean(nameError)}
          autoComplete="off"
          autoCapitalize="none"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          autoFocus={!secret}
          className="h-11 sm:h-9"
        />
      </Field>
      {multiple ? (
        <SecretFieldsEditor type={type} value={fields} onChange={setFields} issue={submitted ? issue : null} />
      ) : (
        <Field label={valueLabel} error={shownValueError}>
          {type === "key" ? (
            <SecretValueInput
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={placeholder}
              aria-invalid={Boolean(shownValueError)}
            />
          ) : (
            <Textarea
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={placeholder ?? (type === "ssh" ? "-----BEGIN OPENSSH PRIVATE KEY-----" : undefined)}
              aria-invalid={Boolean(shownValueError)}
              spellCheck={type === "note"}
              autoComplete="off"
              className={cn(SENSITIVE_CLASS, "min-h-32", type === "ssh" && "font-mono md:text-xs")}
            />
          )}
        </Field>
      )}
      {!secret && vaults && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("secrets.vaults.field")}</span>
            <SecretVaultPicker vaults={vaults} value={vault} onChange={setVault} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("secrets.form.approval")}</span>
            <Select
              label={t("secrets.form.approval")}
              value={approval}
              onChange={setApproval}
              className="h-11 sm:h-9"
              leading={<SecretApprovalTile approval={approval} size="sm" />}
              options={SECRET_APPROVALS.map((mode) => ({
                value: mode,
                label: t(`secrets.form.approvalOptions.${mode}`),
                icon: <SecretApprovalTile approval={mode} />,
              }))}
            />
            <span className="text-xs text-muted-foreground">{t(`secrets.form.approvalHints.${approval}`)}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13px] font-medium">{t("secrets.form.keys")}</span>
            <ApiKeyPicker value={pickedKeys} onToggle={toggleKey} />
            <span className="text-xs text-muted-foreground">{t("secrets.form.keysHint")}</span>
          </div>
        </div>
      )}
    </form>
  );
}
