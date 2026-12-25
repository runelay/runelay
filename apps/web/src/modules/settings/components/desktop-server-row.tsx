import { ComputerIcon, Delete02Icon } from "@hugeicons/core-free-icons";
import { m, useReducedMotion } from "motion/react";
import { useState } from "react";
import { PanelServerIcon } from "@/components/layout/panel-icons";
import { IconAction } from "@/components/ui/action/icon-action";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { SERVER_NAME_MAX_LENGTH } from "@/modules/settings/constants/settings.constants";
import type { DesktopServer } from "@/types/runelay-desktop";
import { InlineEditText } from "./inline-edit-text";
import { SettingsAction } from "./settings-action";

interface DesktopServerRowProps {
  server: DesktopServer;
  active: boolean;
  restarting: boolean;
  switchDisabled: boolean;
  onSwitch: () => void;
  onRename: (name: string) => void;
  onRemove: () => void;
}

const normalizeServerName = (draft: string) => {
  const name = draft.trim();
  return name && name.length <= SERVER_NAME_MAX_LENGTH ? name : null;
};

export function DesktopServerRow({
  server,
  active,
  restarting,
  switchDisabled,
  onSwitch,
  onRename,
  onRemove,
}: DesktopServerRowProps) {
  const t = useT();
  const reducedMotion = useReducedMotion();
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const local = server.kind === "local";

  return (
    <m.div
      layout
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={reducedMotion ? UI_REDUCED_MOTION : UI_SPRING}
      className="flex min-h-14 items-center gap-3 px-3.5 py-1.5"
    >
      <GlassTile icon={local ? ComputerIcon : PanelServerIcon} color={active ? "blue" : "gray"} size="md" />
      <div className="flex min-w-0 flex-1 flex-col">
        {local ? (
          <span className="flex h-8 items-center truncate text-[13px] font-medium">{server.name}</span>
        ) : (
          <InlineEditText
            value={server.name}
            normalize={normalizeServerName}
            onSave={onRename}
            inputLabel={t("settings.servers.nameLabel")}
            editLabel={t("settings.servers.rename")}
            saveLabel={t("settings.servers.saveName")}
            cancelLabel={t("settings.servers.cancel")}
            textClassName="font-medium text-foreground"
          />
        )}
        <span className="-mt-1 truncate text-[12px] text-muted-foreground">
          {server.url ?? t("settings.servers.thisComputer")}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {active ? (
          <span className="rounded-md bg-success/15 px-1.5 text-[11px] leading-[18px] font-medium text-success">
            {t("settings.servers.active")}
          </span>
        ) : (
          <SettingsAction
            loading={restarting}
            loadingText={t("settings.servers.restarting")}
            disabled={switchDisabled}
            onClick={onSwitch}
          >
            {t("settings.servers.use")}
          </SettingsAction>
        )}
        {!local && !active && (
          <ConfirmPopover
            open={confirmingRemove}
            onOpenChange={setConfirmingRemove}
            trigger={<IconAction icon={Delete02Icon} label={t("settings.servers.remove")} tone="destructive" />}
            title={t("settings.servers.removeTitle", { name: server.name })}
            description={t("settings.servers.removeDescription")}
            confirmLabel={t("settings.servers.remove")}
            onConfirm={onRemove}
          />
        )}
      </div>
    </m.div>
  );
}
