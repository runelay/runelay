import type { ShareKind } from "@runelay/shared";
import type { useT } from "@/lib/i18n";
import type { ReviewFinding } from "./review-texts";

type Translate = ReturnType<typeof useT>;

const placeOf = (t: Translate, kind: ShareKind, { label, source, line }: ReviewFinding) => {
  if (label === "shares.review.name") return t("shares.review.hidden.name");
  if (label === "shares.review.description") return t("shares.review.hidden.description");
  if (!source) return t("shares.review.hidden.line", { line });
  if (label) return t("shares.review.hidden.path", { source });
  if (kind === "secret") return t("shares.review.hidden.field", { source });
  return t("shares.review.hidden.lineOf", { line, source });
};

export const hiddenAdvice = (t: Translate, kind: ShareKind, findings: ReviewFinding[]) => {
  const [first] = findings;
  if (!first) return null;
  const place = placeOf(t, kind, first);
  const more = findings.length - 1;
  return more
    ? t.plural("shares.review.hidden.checkMore", more, { place })
    : t("shares.review.hidden.check", { place });
};
