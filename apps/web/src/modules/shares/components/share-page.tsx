import { m } from "motion/react";
import { skeletonOnScreen } from "@/components/ui/display/skeleton-fade";
import { useT } from "@/lib/i18n";
import { useCountdown } from "@/lib/use-countdown";
import { SECRET_TYPE_COLOR } from "@/modules/secrets/constants/secret.constants";
import { useOpenedShare } from "@/modules/shares/stores/opened-share.store";
import { ShareFailed } from "./share-failed";
import { ShareNotice } from "./share-notice";
import { ShareOpened } from "./share-opened";
import { SharePageSkeleton } from "./share-page-skeleton";
import { ShareStage } from "./share-stage";
import { ShareWaiting } from "./share-waiting";

const ENTER = { duration: 0.35, ease: [0.2, 0, 0, 1] } as const;

export function SharePage() {
  const t = useT();
  const screen = useOpenedShare();
  const expiresAt = "expiresAt" in screen ? screen.expiresAt : null;
  const lasting = expiresAt && !(screen.step === "opened" && screen.oneTime);
  const expired = useCountdown(lasting ? Date.parse(expiresAt) : Number.POSITIVE_INFINITY) === 0;

  if (screen.step === "opening") return <SharePageSkeleton />;

  const step = expired ? "gone" : screen.step;

  return (
    <ShareStage color={screen.step === "opened" && !expired ? SECRET_TYPE_COLOR[screen.payload.type] : "gray"}>
      <m.div
        key={step}
        initial={skeletonOnScreen() ? false : { opacity: 0, y: 8, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={ENTER}
        className="flex w-full flex-col items-center"
      >
        {(expired || screen.step === "gone") && <ShareNotice title={t("shares.page.gone")} />}
        {screen.step === "insecure" && <ShareNotice title={t("shares.page.insecure")} />}
        {screen.step === "failed" && <ShareFailed retryAt={screen.retryAt} busy={screen.busy} />}
        {!expired && screen.step === "waiting" && <ShareWaiting expiresAt={screen.expiresAt} busy={screen.busy} />}
        {!expired && screen.step === "opened" && (
          <ShareOpened payload={screen.payload} oneTime={screen.oneTime} expiresAt={screen.expiresAt} />
        )}
      </m.div>
    </ShareStage>
  );
}
