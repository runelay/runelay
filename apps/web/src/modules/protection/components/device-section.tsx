import type { ProtectionView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { deviceStatusQuery } from "@/modules/protection/api/device.api";
import { MacIcon } from "@/modules/protection/constants/protection-icons";
import { useProtectionActions } from "@/modules/protection/hooks/use-protection-actions";
import { useDeviceWait } from "@/modules/protection/stores/device-wait.store";
import { confirmsHere } from "@/modules/protection/utils/confirms-here";
import { SettingsAction } from "@/modules/settings/components/settings-action";
import { SettingsConfirm } from "@/modules/settings/components/settings-confirm";
import { SettingsGroup } from "@/modules/settings/components/settings-group";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { DeviceWaitLabel } from "./device-wait-label";
import { DeviceWaitStatus } from "./device-wait-status";
import { WaitRing } from "./wait-ring";

export function DeviceSection({ devices }: { devices: ProtectionView["devices"] }) {
  const t = useT();
  const { seconds, until, total } = useDeviceWait();
  const { data: here } = useQuery(deviceStatusQuery);
  const { enroll, remove } = useProtectionActions();
  const cancelled = seconds === 0 && enroll.data !== undefined && "cancelled" in enroll.data && enroll.data.cancelled;
  const enrollable = here?.supported && !confirmsHere(here, devices);
  const again = here?.state === "invalidated";

  return (
    <SettingsGroup title={t("protection.devices.title")}>
      {devices.map(({ id, name, createdAt, lastUsedAt }) => {
        const current = id === here?.deviceId;
        return (
          <SettingsRow
            key={id}
            icon={MacIcon}
            color="blue"
            title={name}
            tag={current ? t("protection.devices.current") : undefined}
            detail={[
              "Touch ID",
              t("protection.devices.addedAt", { when: formatRelative(createdAt) }),
              lastUsedAt && t("protection.devices.usedAt", { when: formatRelative(lastUsedAt) }),
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <SettingsConfirm
              label={t("protection.devices.remove")}
              title={t("protection.devices.removeTitle", { name })}
              description={t("protection.devices.removeDescription")}
              loading={remove.isPending && remove.variables.id === id}
              onConfirm={() => remove.mutate({ id, name })}
            />
          </SettingsRow>
        );
      })}
      {enrollable && (
        <SettingsRow
          icon={MacIcon}
          color="blue"
          title={t(again ? "protection.devices.addAgain" : "protection.devices.add")}
          detail={
            cancelled
              ? t("protection.wait.cancelled")
              : t(again ? "protection.devices.addAgainHint" : "protection.devices.addHint")
          }
        >
          <DeviceWaitStatus cancelled={cancelled} />
          <SettingsAction loading={enroll.isPending} disabled={seconds > 0} onClick={() => enroll.mutate()}>
            {seconds > 0 ? (
              <>
                <WaitRing key={until} until={until} total={total} size={16} radius={8} />
                <DeviceWaitLabel />
              </>
            ) : (
              t("protection.devices.addAction")
            )}
          </SettingsAction>
        </SettingsRow>
      )}
      {devices.length === 0 && !enrollable && (
        <SettingsRow
          icon={MacIcon}
          color="gray"
          title={t("protection.devices.none")}
          detail={t("protection.devices.noneHint")}
        />
      )}
    </SettingsGroup>
  );
}
