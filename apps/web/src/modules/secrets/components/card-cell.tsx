import { type ChangeEvent, useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { SENSITIVE_CLASS } from "@/lib/sensitive";
import { cn } from "@/lib/utils";
import { looksMistyped, typedCardValue } from "@/modules/secrets/utils/card";
import { CellInput } from "./cell-input";
import { CellMessage } from "./cell-message";
import { SecretCell } from "./secret-cell";

const AUTOCOMPLETE: Record<string, string> = {
  number: "cc-number",
  cardholder: "cc-name",
  expiry: "cc-exp",
  securityCode: "cc-csc",
};

const EXAMPLE: Record<string, string> = { number: "0000 0000 0000 0000", securityCode: "000" };

interface CardCellProps {
  field: string;
  value: string;
  stored: boolean;
  label: string;
  error?: string;
  className?: string;
  onChange: (value: string) => void;
}

export function CardCell({ field, value, stored, label, error, className, onChange }: CardCellProps) {
  const t = useT();
  const id = useId();
  const [finished, setFinished] = useState(false);
  const mistyped = field === "number" && looksMistyped(value, finished);
  const example = field === "expiry" ? t("secrets.form.expiryExample") : EXAMPLE[field];

  const type = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const atEnd = target.selectionStart === target.value.length;
    setFinished(false);
    onChange(atEnd ? typedCardValue(field, target.value) : target.value);
  };

  return (
    <SecretCell
      label={label}
      htmlFor={id}
      invalid={Boolean(error)}
      className={className}
      message={
        error ? (
          <CellMessage text={error} />
        ) : (
          mistyped && <CellMessage tone="warning" text={t("secrets.form.cardCheck")} />
        )
      }
    >
      <CellInput
        id={id}
        type={field === "securityCode" ? "password" : "text"}
        value={value}
        autoComplete={AUTOCOMPLETE[field]}
        inputMode={field === "cardholder" ? undefined : "numeric"}
        autoCapitalize={field === "cardholder" ? "characters" : undefined}
        aria-invalid={Boolean(error) || undefined}
        placeholder={stored ? t("secrets.form.keepShort") : example}
        onChange={type}
        onBlur={() => {
          setFinished(true);
          onChange(typedCardValue(field, value));
        }}
        className={cn(SENSITIVE_CLASS, "tabular-nums")}
      />
    </SecretCell>
  );
}
