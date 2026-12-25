import type { SecretView } from "@runelay/shared";
import type { useT } from "@/lib/i18n";

export const secretKind = ({ type, fieldNames }: SecretView, t: ReturnType<typeof useT>) =>
  type === "env" && fieldNames ? t.plural("secrets.fieldCount", fieldNames.length) : t(`secrets.types.${type}`);
