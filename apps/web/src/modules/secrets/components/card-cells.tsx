import { useT } from "@/lib/i18n";
import type { FieldDraft } from "@/modules/secrets/utils/secret-fields";
import { CardCell } from "./card-cell";

const CORNERS: Record<string, string> = {
  number: "rounded-t-xl",
  expiry: "rounded-bl-xl",
  securityCode: "rounded-br-xl",
};

interface CardCellsProps {
  fields: FieldDraft[];
  last: boolean;
  errorFor: (key: string) => string | undefined;
  onEdit: (key: string, value: string) => void;
}

export function CardCells({ fields, last, errorFor, onEdit }: CardCellsProps) {
  const t = useT();

  const cell = (name: string) => {
    const field = fields.find((candidate) => candidate.name === name);
    return (
      field && (
        <CardCell
          field={name}
          value={field.value}
          stored={field.stored}
          label={t(`secrets.fieldLabels.${name}` as "secrets.fieldLabels.number")}
          error={errorFor(field.key)}
          className={last || name === "number" ? CORNERS[name] : undefined}
          onChange={(value) => onEdit(field.key, value)}
        />
      )
    );
  };

  return (
    <div className="[&>*+*]:hairline-t">
      {cell("number")}
      <div>{cell("cardholder")}</div>
      <div className="grid grid-cols-2 [&>*+*]:hairline-l">
        <div>{cell("expiry")}</div>
        <div>{cell("securityCode")}</div>
      </div>
    </div>
  );
}
