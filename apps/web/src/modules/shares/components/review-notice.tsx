import type { CredentialKind } from "@runelay/shared/share-review";
import { useT } from "@/lib/i18n";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { NoticeBox } from "./notice-box";
import { SharedText } from "./shared-text";

const PLACES_SHOWN = 3;
const KINDS_SHOWN = 4;

export function ReviewNotice({ findings }: { findings: ReviewFinding[] }) {
  const t = useT();
  if (findings.length === 0) return null;

  const placeOf = ({ label, source, line }: ReviewFinding) =>
    [source, label ? t(label) : t("shares.review.line", { line })].filter(Boolean).join(", ");
  const foundIn = ({ found }: ReviewFinding) =>
    found
      .slice(0, KINDS_SHOWN)
      .map((what) => t(`shares.review.kinds.${what as CredentialKind}`))
      .join(", ");
  const more = findings.length - PLACES_SHOWN;

  return (
    <NoticeBox title={t("shares.review.credentials")}>
      <ul className="flex flex-col gap-0.5 text-muted-foreground">
        {findings.slice(0, PLACES_SHOWN).map((finding) => (
          <li key={`${finding.source}:${finding.label}:${finding.line}`} className="wrap-anywhere">
            {foundIn(finding)} · <SharedText text={placeOf(finding)} />
          </li>
        ))}
        {more > 0 && <li>{t.plural("shares.review.more", more)}</li>}
      </ul>
    </NoticeBox>
  );
}
