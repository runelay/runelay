import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CredentialKind } from "@runelay/shared/share-review";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { SharedText } from "./shared-text";

const PLACES_SHOWN = 3;
const CODES_SHOWN = 4;

interface ReviewNoticeProps {
  about: "credentials" | "hidden";
  findings: ReviewFinding[];
  className?: string;
}

export function ReviewNotice({ about, findings, className }: ReviewNoticeProps) {
  const t = useT();
  if (findings.length === 0) return null;

  const placeOf = ({ label, source, line }: ReviewFinding) =>
    [source, label ? t(label) : t("shares.review.line", { line })].filter(Boolean).join(", ");
  const foundIn = ({ found }: ReviewFinding) =>
    found
      .slice(0, CODES_SHOWN)
      .map((what) => (about === "hidden" ? what : t(`shares.review.kinds.${what as CredentialKind}`)))
      .join(", ");
  const more = findings.length - PLACES_SHOWN;

  return (
    <div role="note" className={cn("flex w-full gap-3 rounded-xl bg-warning/12 px-3.5 py-3 text-[13px]", className)}>
      <HugeiconsIcon icon={Alert02Icon} size={18} strokeWidth={1.6} className="mt-px shrink-0 text-warning" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">{t(`shares.review.${about}`)}</p>
        <ul className="flex flex-col gap-0.5 text-muted-foreground">
          {findings.slice(0, PLACES_SHOWN).map((finding) => (
            <li key={`${finding.source}:${finding.label}:${finding.line}`} className="wrap-anywhere">
              {foundIn(finding)} · <SharedText text={placeOf(finding)} />
            </li>
          ))}
          {more > 0 && <li>{t.plural("shares.review.more", more)}</li>}
        </ul>
      </div>
    </div>
  );
}
