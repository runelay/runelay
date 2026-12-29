import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { SECRET_FIELDS_MAX, type SecretType } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { isPlainSecretField } from "@/modules/secrets/constants/secret.constants";
import { type FieldDraft, fieldDraft, fieldLabelKey } from "@/modules/secrets/utils/secret-fields";
import { CellInput } from "./cell-input";
import { SecretValueCell } from "./secret-value-cell";

const FIRST = "first:*:rounded-t-xl";
const LAST = "last:*:rounded-b-xl";

interface SecretFieldsEditorProps {
  type: SecretType;
  value: FieldDraft[];
  lead?: ReactNode;
  errorFor: (key: string) => string | undefined;
  onChange: (change: (fields: FieldDraft[]) => FieldDraft[]) => void;
}

export function SecretFieldsEditor({ type, value, lead, errorFor, onChange }: SecretFieldsEditorProps) {
  const t = useT();
  const [added, setAdded] = useState<string | null>(null);

  const placeholderOf = ({ name }: FieldDraft, labelKey?: string) => {
    if (!labelKey) return t("secrets.form.fieldValuePlaceholder");
    return type === "login" && name === "url" ? t("secrets.form.urlExample") : undefined;
  };

  const edit = (key: string, change: Partial<FieldDraft>) =>
    onChange((fields) => fields.map((field) => (field.key === key ? { ...field, ...change } : field)));

  const add = () => {
    const field = fieldDraft();
    setAdded(field.key);
    onChange((fields) => [...fields, field]);
  };

  const remove = ({ key, name, preset }: FieldDraft) =>
    onChange((fields) =>
      preset
        ? fields.map((field) => (field.key === key ? { ...fieldDraft(name), preset } : field))
        : fields.filter((field) => field.key !== key),
    );

  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <legend className="sr-only">{t("secrets.form.fields")}</legend>
      {(lead || value.length > 0) && (
        <div className="rounded-xl bg-foreground/[0.04]">
          {lead}
          <ul className={cn("flex flex-col [&>*+*]:hairline-t", lead && value.length > 0 && "hairline-t")}>
            <AnimatePresence initial={false}>
              {value.map((field) => {
                const labelKey = field.preset ? fieldLabelKey(type, field.name) : undefined;
                const name = labelKey ? t(labelKey) : field.name || t("secrets.form.fieldName");
                const removable = field.stored || (!field.preset && (value.length > 1 || Boolean(lead)));
                return (
                  <m.li
                    key={field.key}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ ...UI_SPRING, mass: 0.7 }}
                    className={cn("overflow-hidden", !lead && FIRST, LAST)}
                  >
                    <SecretValueCell
                      name={name}
                      label={
                        field.preset || field.stored ? (
                          <span className={cn(!labelKey && "font-mono wrap-anywhere")}>{name}</span>
                        ) : (
                          <CellInput
                            value={field.name}
                            onChange={(event) => edit(field.key, { name: event.target.value.trim() })}
                            aria-label={t("secrets.form.fieldName")}
                            placeholder={t("secrets.form.fieldName")}
                            autoCapitalize="none"
                            autoFocus={field.key === added}
                            className="font-mono font-normal placeholder:font-sans placeholder:text-muted-foreground/70 sm:h-5 md:text-xs"
                          />
                        )
                      }
                      value={field.value}
                      stored={field.stored}
                      plain={isPlainSecretField(type, field.name)}
                      placeholder={placeholderOf(field, labelKey)}
                      error={errorFor(field.key)}
                      onChange={(next) => edit(field.key, { value: next })}
                      onRemove={removable ? () => remove(field) : undefined}
                    />
                  </m.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={value.length >= SECRET_FIELDS_MAX}
        onClick={add}
        className="h-11 w-fit sm:h-8"
      >
        <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
        {t("secrets.form.addField")}
      </Button>
    </fieldset>
  );
}
