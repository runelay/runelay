import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { SECRET_FIELDS_MAX, type SecretType } from "@runelay/shared";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  type FieldDraft,
  type FieldIssue,
  fieldDraft,
  fieldLabelKey,
  skippedFields,
} from "@/modules/secrets/utils/secret-fields";
import { CardFieldInput } from "./card-field-input";
import { SecretValueInput } from "./secret-value-input";

interface SecretFieldsEditorProps {
  type: SecretType;
  value: FieldDraft[];
  onChange: (change: (fields: FieldDraft[]) => FieldDraft[]) => void;
  issue: FieldIssue | null;
}

export function SecretFieldsEditor({ type, value, onChange, issue }: SecretFieldsEditorProps) {
  const t = useT();
  const skipped = value.some((field) => field.value) ? skippedFields(value) : 0;

  const edit = (key: string, change: Partial<FieldDraft>) =>
    onChange((fields) => fields.map((field) => (field.key === key ? { ...field, ...change } : field)));

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] font-medium">{t("secrets.form.fields")}</legend>
      <ul className="-mt-1 flex flex-col">
        <AnimatePresence initial={false}>
          {value.map((field) => {
            const fixed = field.stored || field.preset;
            const labelKey = fixed && fieldLabelKey(type, field.name);
            const label = labelKey ? t(labelKey) : field.name || t("secrets.form.fieldName");
            return (
              <m.li
                key={field.key}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ ...UI_SPRING, mass: 0.7 }}
                className="-mx-1 overflow-hidden px-1"
              >
                <div className="flex items-start gap-1 py-1">
                  <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
                    {fixed ? (
                      <span
                        title={field.name}
                        className={cn(
                          "truncate px-1 text-[13px] sm:w-[42%] sm:shrink-0 sm:px-3 sm:leading-9",
                          !labelKey && "font-mono",
                        )}
                      >
                        {label}
                      </span>
                    ) : (
                      <Input
                        value={field.name}
                        onChange={(event) => edit(field.key, { name: event.target.value.trim() })}
                        aria-label={t("secrets.form.fieldName")}
                        placeholder={t("secrets.form.fieldName")}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="h-11 font-mono placeholder:font-sans sm:h-9 sm:w-[42%] sm:shrink-0"
                      />
                    )}
                    {type === "card" && labelKey ? (
                      <CardFieldInput
                        field={field.name}
                        value={field.value}
                        stored={field.stored}
                        label={t("secrets.form.fieldValue", { name: label })}
                        onChange={(next) => edit(field.key, { value: next })}
                      />
                    ) : (
                      <SecretValueInput
                        value={field.value}
                        onChange={(event) => edit(field.key, { value: event.target.value })}
                        aria-label={t("secrets.form.fieldValue", { name: label })}
                        placeholder={t(field.stored ? "secrets.form.keepValue" : "secrets.form.fieldValuePlaceholder")}
                      />
                    )}
                  </div>
                  <IconAction
                    type="button"
                    icon={Cancel01Icon}
                    label={t("secrets.form.removeField", { name: label })}
                    disabled={value.length === 1}
                    onClick={() => onChange((fields) => fields.filter(({ key }) => key !== field.key))}
                    className={cn("size-11 sm:mt-0.5 sm:size-8", fixed ? "mt-6" : "mt-12")}
                  />
                </div>
              </m.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={value.length >= SECRET_FIELDS_MAX}
        onClick={() => onChange((fields) => [...fields, fieldDraft()])}
        className="h-11 w-fit sm:h-8"
      >
        <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
        {t("secrets.form.addField")}
      </Button>
      {issue ? (
        <p role="alert" className="text-xs text-destructive">
          {t(`secrets.form.issues.${issue}`)}
        </p>
      ) : (
        skipped > 0 && <p className="text-xs text-muted-foreground">{t.plural("secrets.form.emptySkipped", skipped)}</p>
      )}
    </fieldset>
  );
}
