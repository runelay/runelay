import { useT } from "@/lib/i18n";
import { useDeviceWait } from "@/modules/protection/stores/device-wait.store";

export function DeviceWaitStatus({ cancelled }: { cancelled: boolean }) {
  const t = useT();
  const { seconds, total } = useDeviceWait();

  return (
    <span role="status" className="sr-only">
      {seconds > 0
        ? t("protection.wait.announce", { seconds: Math.ceil(total / 1_000) })
        : cancelled && t("protection.wait.cancelled")}
    </span>
  );
}
