import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { type CatalogFieldView, type CatalogInstallView, sourceNameSchema } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { translateMessage, useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import type { InstallOptions } from "@/modules/catalog/api/catalog.api";
import { nextAccountName } from "@/modules/catalog/utils/account-name";
import { sourcesQuery } from "@/modules/sources/api/sources.api";

interface InstallConnectorFormProps {
  details: CatalogInstallView;
  accountOf?: string;
  pending: boolean;
  error?: string;
  onSubmit: (options: InstallOptions) => void;
}

const initialValues = (fields: CatalogFieldView[]) =>
  Object.fromEntries(fields.map((field) => [field.name, field.default ?? ""]));

export function InstallConnectorForm({ details, accountOf, pending, error, onSubmit }: InstallConnectorFormProps) {
  const t = useT();
  const { name, fields, setup, tokenUrl, address, confirmAddress } = details;
  const { data: sources } = useQuery(sourcesQuery);
  const [values, setValues] = useState(() => initialValues(fields));
  const [edited, setEdited] = useState<string | null>(null);
  const account =
    edited ?? (accountOf ? nextAccountName(accountOf, new Set(sources?.map((source) => source.name))) : "");
  const parsed = sourceNameSchema.safeParse(account);
  const issue = !accountOf || parsed.success || !account.trim() ? undefined : parsed.error.issues[0]?.message;
  const ready = fields.every((field) => values[field.name]?.trim()) && (!accountOf || parsed.success);
  const linked = fields.find(({ secret }) => secret) ?? fields[0];
  const target = confirmAddress ? address : null;

  const change = (field: string, value: string) => setValues((previous) => ({ ...previous, [field]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || pending) return;
    onSubmit({
      fields: Object.fromEntries(fields.map((field) => [field.name, values[field.name]?.trim() ?? ""])),
      ...(target ? { address: target } : {}),
      ...(accountOf && parsed.success ? { name: parsed.data } : {}),
    });
  };

  const link = tokenUrl && (
    <a
      href={tokenUrl}
      target="_blank"
      rel="noreferrer"
      className="underline-offset-4 hover:text-foreground hover:underline"
    >
      {t("sources.token.create", { name })}
    </a>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {setup && <p className="text-[13px] text-pretty whitespace-pre-line text-muted-foreground">{setup}</p>}
      {fields.map((field, index) => {
        const label = field.label ?? (field.name === "token" ? t("sources.token.label") : field.name);
        const value = values[field.name] ?? "";
        return (
          <Field key={field.name} label={label} hint={field === linked && link}>
            {field.choices.length > 0 ? (
              <Select
                value={value}
                onChange={(next) => change(field.name, next)}
                options={field.choices.map((choice) => ({ value: choice, label: choice }))}
                label={label}
                placeholder={t("catalog.form.choose")}
              />
            ) : (
              <Input
                type={field.secret ? "password" : "text"}
                value={value}
                onChange={(event) => change(field.name, event.target.value)}
                placeholder={field.secret ? t("catalog.form.paste") : undefined}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus={index === 0}
                className={SENSITIVE_CLASS}
              />
            )}
          </Field>
        );
      })}
      {accountOf && (
        <Field label={t("catalog.addAccount.label")} error={issue && translateMessage(issue)}>
          <Input
            value={account}
            onChange={(event) => setEdited(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
          />
        </Field>
      )}
      {target && (
        <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2.5 dark:bg-muted/40">
          <GlassTile icon={SquareLock02Icon} color="blue" size="md" />
          <div className="flex min-w-0 flex-col">
            <p className="text-[13px] text-pretty">{t("catalog.form.address", { host: new URL(target).host })}</p>
            <p className="truncate font-mono text-[12px] text-muted-foreground" title={target}>
              {target}
            </p>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-pretty text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={!ready}>
          {t("sources.token.submit")}
        </Button>
      </div>
    </form>
  );
}
