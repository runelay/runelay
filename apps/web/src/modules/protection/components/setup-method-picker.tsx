import { GlassTile } from "@/components/ui/display/glass-tile";
import { useT } from "@/lib/i18n";
import { AuthenticatorIcon, TouchIdIcon } from "@/modules/protection/constants/protection-icons";
import { useDeviceWait } from "@/modules/protection/stores/device-wait.store";
import { DeviceWaitLabel } from "./device-wait-label";
import { DeviceWaitStatus } from "./device-wait-status";
import { WaitRing } from "./wait-ring";

interface SetupMethodPickerProps {
  busy: boolean;
  cancelled: boolean;
  onDevice: () => void;
  onTotp: () => void;
}

export function SetupMethodPicker({ busy, cancelled, onDevice, onTotp }: SetupMethodPickerProps) {
  const t = useT();
  const { seconds, until, total } = useDeviceWait();
  const options = [
    { id: "device", icon: TouchIdIcon, color: "pink", onPick: onDevice },
    { id: "totp", icon: AuthenticatorIcon, color: "purple", onPick: onTotp },
  ] as const;

  return (
    <div className="flex flex-col gap-2">
      {options.map(({ id, icon, color, onPick }) => {
        const waiting = id === "device" && seconds > 0;
        return (
          <button
            key={id}
            type="button"
            disabled={busy || waiting}
            onClick={onPick}
            className="pressable flex w-full items-center gap-3 rounded-xl bg-foreground/[0.045] p-3.5 text-left outline-none hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-foreground/[0.055] dark:hover:bg-foreground/10"
          >
            <span className="relative flex">
              <GlassTile icon={icon} color={waiting ? "gray" : color} size="picker" />
              {waiting && (
                <WaitRing key={until} until={until} total={total} size={44} radius={14} className="absolute -inset-1" />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[13px] font-semibold">{t(`protection.setup.${id}`)}</span>
              <span className="text-xs text-muted-foreground">
                {waiting ? (
                  <DeviceWaitLabel />
                ) : (
                  t(id === "device" && cancelled ? "protection.wait.cancelled" : `protection.setup.${id}Hint`)
                )}
              </span>
            </span>
          </button>
        );
      })}
      <DeviceWaitStatus cancelled={cancelled} />
    </div>
  );
}
