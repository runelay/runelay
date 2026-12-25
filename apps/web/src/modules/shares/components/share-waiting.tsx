import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { confirmOpening } from "@/modules/shares/stores/opened-share.store";
import { ShareAvailability } from "./share-availability";
import { ShareHero } from "./share-hero";

interface ShareWaitingProps {
  expiresAt: string | null;
  busy: boolean;
}

export function ShareWaiting({ expiresAt, busy }: ShareWaitingProps) {
  const t = useT();

  return (
    <div className="flex w-full max-w-80 flex-col items-center">
      <ShareHero
        tile={<GlassTile icon={SquareLock02Icon} color="gray" size="hero" />}
        title={t("shares.page.onceTitle")}
        description={t("shares.page.onceHint")}
        availability={<ShareAvailability expiresAt={expiresAt} />}
      />
      <Button
        loading={busy}
        onClick={confirmOpening}
        className="mt-6.5 h-11 w-full rounded-xl text-sm font-semibold sm:h-10.5"
      >
        {t("shares.page.see")}
      </Button>
    </div>
  );
}
