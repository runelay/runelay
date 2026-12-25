import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { Island } from "@/components/ui/overlay/island";
import { useDialogOpen } from "@/lib/dialog-open";
import { useT } from "@/lib/i18n";
import { cue } from "@/lib/sound";
import { readStorage, writeStorage } from "@/lib/storage";
import { deviceStatusQuery } from "@/modules/protection/api/device.api";
import { protectionQuery } from "@/modules/protection/api/protection.api";
import { TouchIdIcon } from "@/modules/protection/constants/protection-icons";
import { askSetup } from "@/modules/protection/stores/unlock.store";
import { isSnoozed, snoozeDate } from "@/modules/protection/utils/invite-snooze";
import { secretRequestsQuery } from "@/modules/secrets/api/secret-requests.api";
import { secretVaultsQuery } from "@/modules/secrets/api/secret-vaults.api";

type IslandPhase = "invite" | "gone" | "done";

const SNOOZE_KEY = "runelay-protection-invite";
const REQUEST_PATHS = ["/approvals", "/settings/policies", "/secrets/requests"];
const QUIET_PATHS = [...REQUEST_PATHS, "/setup", "/settings/security"];
const DONE_MS = 2_600;

const under = (paths: string[], pathname: string) => paths.some((path) => pathname.startsWith(path));

export function ProtectionIsland() {
  const t = useT();
  const pathname = useLocation({ select: (location) => location.pathname });
  const dialogOpen = useDialogOpen();
  const [phase, setPhase] = useState<IslandPhase>(() =>
    isSnoozed(readStorage(SNOOZE_KEY), Date.now()) ? "gone" : "invite",
  );
  const { data: protection } = useQuery(protectionQuery);
  const enabled = protection && protection.enabledAt !== null;
  const [wasEnabled, setWasEnabled] = useState(enabled);
  const inviting = enabled === false && phase === "invite";
  const { data: vaults } = useQuery({ ...secretVaultsQuery, enabled: inviting });
  const { data: requests } = useQuery({ ...secretRequestsQuery, enabled: inviting, refetchInterval: false });
  const { data: device } = useQuery({ ...deviceStatusQuery, enabled: inviting });

  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    if (enabled && wasEnabled === false) setPhase("done");
  }

  const hasSecrets = Boolean(
    vaults && (vaults.personalCount || vaults.vaults.some(({ itemCount }) => itemCount) || requests?.items.length),
  );
  const done = phase === "done";
  const open =
    !dialogOpen && (done ? !under(REQUEST_PATHS, pathname) : inviting && hasSecrets && !under(QUIET_PATHS, pathname));

  const entered = () => {
    if (!open || !done) return;
    cue("success");
    setTimeout(() => setPhase((now) => (now === "done" ? "gone" : now)), DONE_MS);
  };

  const snooze = () => {
    if (!done) writeStorage(SNOOZE_KEY, snoozeDate(Date.now()));
    setPhase("gone");
  };

  const activate = () => {
    setPhase("gone");
    void askSetup();
  };

  return (
    <Island
      open={open}
      label={t(done ? "protection.off.done" : "protection.off.title")}
      delayed={!done}
      onEntered={entered}
      onDismiss={snooze}
      tile={<GlassTile icon={done ? CheckmarkCircle02Icon : TouchIdIcon} color={done ? "green" : "pink"} size="md" />}
    >
      {!done && (
        <div className="flex flex-col gap-4">
          <p className="text-[13px] leading-5 text-pretty text-muted-foreground">
            {t(device?.supported ? "protection.off.deviceDescription" : "protection.off.description")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={snooze} className="h-9 bg-foreground/[0.1] text-foreground max-sm:h-11">
              {t("protection.off.later")}
            </Button>
            <Button onClick={activate} className="h-9 max-sm:h-11">
              {t("protection.off.action")}
            </Button>
          </div>
        </div>
      )}
    </Island>
  );
}
