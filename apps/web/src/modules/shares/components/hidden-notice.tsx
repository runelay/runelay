import type { ShareKind } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { hiddenAdvice } from "@/modules/shares/utils/hidden-advice";
import type { ReviewFinding } from "@/modules/shares/utils/review-texts";
import { NoticeBox } from "./notice-box";
import { SharedText } from "./shared-text";

export function HiddenNotice({ kind, findings }: { kind: ShareKind; findings: ReviewFinding[] }) {
  const t = useT();
  const advice = hiddenAdvice(t, kind, findings);
  if (!advice) return null;

  return (
    <NoticeBox title={t(kind === "skill" ? "shares.review.hidden.command" : "shares.review.hidden.text")}>
      <p className="text-pretty text-muted-foreground wrap-anywhere">
        <SharedText text={advice} />
      </p>
    </NoticeBox>
  );
}
