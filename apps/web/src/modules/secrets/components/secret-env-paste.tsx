import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { parseEnv } from "@/modules/secrets/utils/parse-env";

interface SecretEnvPasteProps {
  value: string;
  onChange: (value: string) => void;
}

export function SecretEnvPaste({ value, onChange }: SecretEnvPasteProps) {
  const t = useT();
  const { fields, skipped } = parseEnv(value);

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("secrets.create.pasteLabel")}
        placeholder={"DATABASE_URL=postgres://…\nAPI_TOKEN=…"}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        className={cn(SENSITIVE_CLASS, "min-h-48 font-mono md:text-xs")}
      />
      <p aria-live="polite" className={cn(SENSITIVE_CLASS, "text-xs text-muted-foreground")}>
        {fields.length > 0 ? t.plural("secrets.create.pasteFound", fields.length) : t("secrets.create.pasteEmpty")}{" "}
        {skipped.length > 0 && t("secrets.create.pasteSkipped", { names: skipped.join(", ") })}
      </p>
    </div>
  );
}
