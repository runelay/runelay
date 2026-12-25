import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { deviceStatusQuery } from "@/modules/protection/api/device.api";
import { TouchIdIcon } from "@/modules/protection/constants/protection-icons";
import { askSetup } from "@/modules/protection/stores/unlock.store";
import { SecretBox } from "@/modules/secrets/components/secret-box";

export function ProtectionOff() {
  const t = useT();
  const { data: device } = useQuery(deviceStatusQuery);

  return (
    <SecretBox>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <GlassTile icon={TouchIdIcon} color="pink" size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold">{t("protection.off.title")}</h2>
          <p className="text-[13px] text-pretty text-muted-foreground">
            {t(device?.supported ? "protection.off.deviceDescription" : "protection.off.description")}
          </p>
        </div>
        <Button onClick={() => void askSetup()} className="h-11 sm:h-8">
          {t("protection.off.action")}
        </Button>
      </div>
    </SecretBox>
  );
}
