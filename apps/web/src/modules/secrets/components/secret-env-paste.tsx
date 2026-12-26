import { Textarea } from "@/components/ui/form/textarea";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { parseEnv } from "@/modules/secrets/utils/parse-env";

const LISTED_LINES = 8;

interface SecretEnvPasteProps {
  value: string;
  onChange: (value: string) => void;
}

export function SecretEnvPaste({ value, onChange }: SecretEnvPasteProps) {
  const t = useT();
  const { fields, malformed } = parseEnv(value);
  const listed = malformed.slice(0, LISTED_LINES).join(", ");
  const hidden = malformed.length - LISTED_LINES;
  const lines = hidden > 0 ? t("secrets.create.pasteMalformedMore", { lines: listed, count: hidden }) : listed;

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
      <div aria-live="polite" className="flex flex-col gap-1 text-xs text-muted-foreground">
        <p>
          {fields.length > 0 ? t.plural("secrets.create.pasteFound", fields.length) : t("secrets.create.pasteEmpty")}
        </p>
        {malformed.length > 0 && (
          <p className="text-pretty text-foreground">
            {t.plural("secrets.create.pasteMalformed", malformed.length, { lines })}
          </p>
        )}
      </div>
    </div>
  );
}
