import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { desktopStartupQuery } from "@/modules/settings/api/desktop-startup.api";
import { useSetStartup } from "@/modules/settings/hooks/use-set-startup";
import type { RunelayDesktopBridge } from "@/types/runelay-desktop";

interface StartupSwitchProps {
  bridge: RunelayDesktopBridge;
  onToggle?: (enabled: boolean) => void;
}

export function StartupSwitch({ bridge, onToggle }: StartupSwitchProps) {
  const t = useT();
  const reduce = useReducedMotion();
  const { data } = useQuery(desktopStartupQuery(bridge));
  const setStartup = useSetStartup(bridge);
  const on = Boolean(data?.openAtLogin);

  return (
    <>
      <AnimatePresence initial={false}>
        {on && (
          <m.span
            key="on"
            initial={{ opacity: 0, scale: 0.9, x: 6 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: 6 }}
            transition={reduce ? UI_REDUCED_MOTION : { ...UI_SPRING, mass: 0.7 }}
            className="flex shrink-0 items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-medium text-success"
          >
            <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.2} />
            {t("settings.startup.on")}
          </m.span>
        )}
      </AnimatePresence>
      <Switch
        checked={on}
        disabled={!data || setStartup.isPending}
        onCheckedChange={(enabled) => {
          onToggle?.(enabled);
          setStartup.mutate(enabled);
        }}
        label={t("settings.startup.openAtLogin")}
      />
    </>
  );
}
