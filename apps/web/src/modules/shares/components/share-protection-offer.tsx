import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { askSetup } from "@/modules/protection/stores/unlock.store";

export function ShareProtectionOffer() {
  const t = useT();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-2xl bg-foreground/[0.04] px-3.5 py-4 text-sm">
        <HugeiconsIcon icon={SquareLock02Icon} size={18} strokeWidth={1.6} className="shrink-0 text-muted-foreground" />
        {t("shares.protect")}
      </div>
      <Button onClick={() => void askSetup()} className="h-11 rounded-xl text-sm font-semibold sm:h-10.5">
        {t("protection.off.action")}
      </Button>
    </div>
  );
}
