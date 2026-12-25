import { useT } from "@/lib/i18n";
import { useDeviceWait } from "@/modules/protection/stores/device-wait.store";

const FIGURE_SPACE = "\u2007";

export function DeviceWaitLabel() {
  const t = useT();
  const { seconds } = useDeviceWait();

  return (
    <span className="tabular-nums">
      <span aria-hidden>{t("protection.wait.left", { seconds: String(seconds).padStart(2, FIGURE_SPACE) })}</span>
      <span className="sr-only">{t("protection.wait.short")}</span>
    </span>
  );
}
