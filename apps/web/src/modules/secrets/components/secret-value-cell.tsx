import { Cancel01Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { type ReactNode, useId, useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { IGNORED_BY_MANAGERS } from "@/components/ui/form/ignored-by-managers";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { CellInput } from "./cell-input";
import { CellMessage } from "./cell-message";
import { SecretCell } from "./secret-cell";

const ROWS_MIN = 5;
const ROWS_MAX = 16;
const REMOVE =
  "size-10 text-muted-foreground sm:size-8 pointer-fine:opacity-0 pointer-fine:group-hover/cell:opacity-100 pointer-fine:group-focus-within/cell:opacity-100";

interface SecretValueCellProps {
  label: ReactNode;
  name: string;
  value: string;
  stored?: boolean;
  plain?: boolean;
  multiline?: boolean;
  mono?: boolean;
  placeholder?: string;
  error?: string;
  className?: string;
  onChange: (value: string) => void;
  onRemove?: () => void;
}

export function SecretValueCell({
  label,
  name,
  value,
  stored = false,
  plain = false,
  multiline = false,
  mono = false,
  placeholder,
  error,
  className,
  onChange,
  onRemove,
}: SecretValueCellProps) {
  const t = useT();
  const id = useId();
  const [shown, setShown] = useState(false);
  const broken = value.includes("\n");
  const viewable = !plain && !multiline && !broken && value !== "";
  const shared = {
    id,
    value,
    "aria-label": typeof label === "string" ? label : t("secrets.form.fieldValue", { name }),
    "aria-invalid": Boolean(error) || undefined,
    placeholder: stored ? t("secrets.form.keepValue") : placeholder,
  };

  return (
    <SecretCell
      label={label}
      htmlFor={id}
      invalid={Boolean(error)}
      message={<CellMessage text={error} />}
      className={className}
      action={
        (viewable || onRemove) && (
          <div className="contents">
            {onRemove && (
              <IconAction
                type="button"
                icon={Cancel01Icon}
                label={t("secrets.form.removeField", { name })}
                onClick={onRemove}
                className={REMOVE}
              />
            )}
            {viewable && (
              <IconAction
                type="button"
                icon={shown ? ViewOffSlashIcon : ViewIcon}
                label={`${t(shown ? "secrets.form.hideValue" : "secrets.form.showValue")}: ${name}`}
                onClick={() => setShown(!shown)}
                className="size-10 text-muted-foreground sm:size-8"
              />
            )}
          </div>
        )
      }
    >
      {multiline ? (
        <textarea
          {...shared}
          {...IGNORED_BY_MANAGERS}
          rows={Math.min(ROWS_MAX, Math.max(ROWS_MIN, value.split("\n").length))}
          autoComplete="off"
          autoCapitalize={mono ? "none" : undefined}
          spellCheck={!mono}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            SENSITIVE_CLASS,
            "mt-1 max-h-96 w-full resize-none bg-transparent text-base leading-5 outline-none placeholder:text-muted-foreground/60 md:text-sm [field-sizing:content] min-h-25",
            mono && "font-mono md:text-xs md:leading-[18px]",
          )}
        />
      ) : (
        <CellInput
          {...shared}
          type={plain || (shown && !broken) ? "text" : "password"}
          autoComplete={plain ? "off" : "new-password"}
          autoCapitalize="none"
          onChange={(event) => onChange(event.target.value)}
          className={cn(SENSITIVE_CLASS, !plain && shown && "font-mono", viewable && onRemove && "pr-8")}
        />
      )}
    </SecretCell>
  );
}
