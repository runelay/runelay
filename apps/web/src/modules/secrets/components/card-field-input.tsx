import { type ChangeEvent, useState } from "react";
import { useT } from "@/lib/i18n";
import { cardBrand, looksMistyped, typedCardValue } from "@/modules/secrets/utils/card";
import { CardBrandMark } from "./card-brand-mark";
import { SecretValueInput } from "./secret-value-input";

interface CardFieldInputProps {
  field: string;
  value: string;
  stored: boolean;
  label: string;
  onChange: (value: string) => void;
}

const PLACEHOLDER: Record<string, string> = { number: "0000 0000 0000 0000", securityCode: "000" };

export function CardFieldInput({ field, value, stored, label, onChange }: CardFieldInputProps) {
  const t = useT();
  const [finished, setFinished] = useState(false);
  const isNumber = field === "number";
  const brand = isNumber ? cardBrand(value) : null;
  const mistyped = isNumber && looksMistyped(value, finished);
  const example = field === "expiry" ? t("secrets.form.expiryExample") : PLACEHOLDER[field];

  const type = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const atEnd = target.selectionStart === target.value.length;
    setFinished(false);
    onChange(atEnd ? typedCardValue(field, target.value) : target.value);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <SecretValueInput
        value={value}
        shown={field !== "securityCode"}
        adornment={brand && <CardBrandMark brand={brand} />}
        inputMode={field === "cardholder" ? undefined : "numeric"}
        autoCapitalize={field === "cardholder" ? "characters" : undefined}
        onChange={type}
        onBlur={() => {
          setFinished(true);
          onChange(typedCardValue(field, value));
        }}
        aria-label={label}
        className="font-sans tabular-nums"
        placeholder={stored ? t("secrets.form.keepValue") : (example ?? t("secrets.form.fieldValuePlaceholder"))}
      />
      {mistyped && (
        <p role="status" className="px-1 text-xs text-warning">
          {t("secrets.form.cardCheck")}
        </p>
      )}
    </div>
  );
}
