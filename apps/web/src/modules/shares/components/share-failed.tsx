import { WifiError01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { clockTime, useCountdown } from "@/lib/use-countdown";
import { retryOpening } from "@/modules/shares/stores/opened-share.store";
import { ShareHero } from "./share-hero";

interface ShareFailedProps {
  retryAt: number;
  busy: boolean;
}

export function ShareFailed({ retryAt, busy }: ShareFailedProps) {
  const t = useT();
  const seconds = useCountdown(retryAt);

  return (
    <div role="alert" className="flex w-full max-w-80 flex-col items-center">
      <ShareHero
        tile={<GlassTile icon={WifiError01Icon} color="gray" size="hero" />}
        title={t("shares.page.failed")}
        description={seconds > 0 ? t("shares.page.wait", { time: clockTime(seconds) }) : undefined}
      />
      <Button
        variant="glass"
        loading={busy}
        disabled={seconds > 0}
        onClick={retryOpening}
        className="mt-6.5 h-11 w-full rounded-xl text-sm sm:h-10.5"
      >
        {t("shares.page.retry")}
      </Button>
    </div>
  );
}
