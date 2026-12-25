import { Link04Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Switch } from "@/components/ui/form/switch";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { shareSettingsQuery } from "@/modules/shares/api/shares.api";
import { useUpdateShareSettings } from "@/modules/shares/hooks/use-update-share-settings";

export function ShareLinksSetting() {
  const t = useT();
  const { data: settings } = useQuery(shareSettingsQuery);
  const update = useUpdateShareSettings();
  const anchor = useRef<HTMLSpanElement>(null);
  const [confirming, setConfirming] = useState(false);

  if (!settings) return null;

  const { shareLinks, canManage } = settings;

  return (
    <SettingsRow
      icon={Link04Icon}
      color="blue"
      title={t("shares.settings.title")}
      detail={t(shareLinks ? "shares.settings.on" : "shares.settings.off")}
    >
      <span ref={anchor}>
        <Switch
          checked={shareLinks}
          disabled={!canManage}
          disabledReason={t("shares.settings.readOnly")}
          label={t("shares.settings.title")}
          onCheckedChange={(next) => (next ? update.mutate({ shareLinks: true }) : setConfirming(true))}
        />
      </span>
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        anchorRef={anchor}
        title={t("shares.settings.confirmTitle")}
        description={t("shares.settings.confirmDescription")}
        confirmLabel={t("shares.settings.confirm")}
        onConfirm={() => update.mutate({ shareLinks: false })}
      />
    </SettingsRow>
  );
}
