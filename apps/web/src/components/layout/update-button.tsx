import { Download04Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { Popover } from "@/components/ui/overlay/popover";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  DESKTOP_OPEN_LINK,
  startUpdate,
  UPDATE_COMMAND,
  versionQuery,
  waitForVersionChange,
} from "@/modules/system/api/system.api";
import { ReleaseNotes } from "@/modules/system/components/release-notes";
import { useDesktopUpdate } from "@/modules/system/hooks/use-desktop-update";
import { RAIL_TARGET } from "./rail-target";

export function UpdateButton({ mobile = false }: { mobile?: boolean }) {
  const t = useT();
  const { data } = useQuery(versionQuery);
  const [open, setOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const desktop = useDesktopUpdate(Boolean(data?.desktop && data.updateAvailable));

  if (!data?.updateAvailable) return null;

  const busy = updating || desktop.downloading;

  const busyLabel = desktop.downloading ? "layout.update.downloading" : "layout.update.updatingTo";

  const desktopHint = !desktop.supported
    ? "layout.update.desktopBrowserHint"
    : desktop.ready
      ? "layout.update.desktopReadyHint"
      : "layout.update.desktopHint";

  const updateDesktop = () => {
    setOpen(false);
    if (desktop.supported) desktop.install();
    else window.location.assign(DESKTOP_OPEN_LINK);
  };

  const copyCommand = () =>
    navigator.clipboard.writeText(UPDATE_COMMAND).then(
      () => {
        setOpen(false);
        toast(translate("layout.update.commandCopied"), "info");
      },
      () => toast(UPDATE_COMMAND, "info", 8000),
    );

  const update = () => {
    setOpen(false);
    setUpdating(true);
    startUpdate()
      .then(() => {
        toast(translate("layout.update.updatingToast", { version: data.latest ?? "" }), "info", 6000);
        return waitForVersionChange(data.current);
      })
      .then((changed) => {
        if (changed) return window.location.reload();
        setUpdating(false);
        toast(translate("layout.update.unfinished"), "error");
      })
      .catch((error: Error) => {
        setUpdating(false);
        toast(translateError(error), "error");
      });
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      side={mobile ? "bottom" : "right"}
      fitViewport={mobile}
      align="end"
      sideOffset={10}
      className="w-80 p-0"
      trigger={
        <m.button
          type="button"
          disabled={busy}
          aria-label={
            busy
              ? t(busyLabel, { version: data.latest ?? "" })
              : t("layout.update.available", { version: data.latest ?? "" })
          }
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          data-sound="open"
          className={cn(
            mobile ? "mobile-more-row relative" : RAIL_TARGET,
            "flex items-center justify-center text-muted-foreground transition-colors duration-200 not-disabled:hover:bg-foreground/[0.06] not-disabled:hover:text-foreground disabled:opacity-70",
          )}
        >
          <HugeiconsIcon
            icon={busy ? RefreshIcon : Download04Icon}
            size={20}
            strokeWidth={1.8}
            className={busy ? "animate-spin" : undefined}
          />
          {mobile ? (
            <span className="truncate">
              {busy
                ? t(busyLabel, { version: data.latest ?? "" })
                : t("layout.update.available", { version: data.latest ?? "" })}
            </span>
          ) : (
            !busy && <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-foreground" />
          )}
        </m.button>
      }
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold">
            {t("layout.update.available", { version: data.latest ?? "" })}
          </span>
          <span className="text-[12px] text-muted-foreground">
            {t("layout.update.currentVersion", { version: data.current })}
          </span>
        </div>
        {data.notes && <ReleaseNotes notes={data.notes} />}
        {data.releaseUrl && (
          <a
            href={data.releaseUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[12px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("layout.update.viewRelease")}
          </a>
        )}
        <p className="text-[12px] text-muted-foreground">
          {data.desktop
            ? t(desktopHint)
            : data.canUpdate
              ? t("layout.update.serverHint")
              : t("layout.update.manualHint")}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            {t("layout.update.notNow")}
          </Button>
          {data.desktop ? (
            <Button size="sm" cue="tap" onClick={updateDesktop}>
              {!desktop.supported
                ? t("layout.update.openApp")
                : desktop.ready
                  ? t("layout.update.restart")
                  : t("layout.update.update")}
            </Button>
          ) : (
            <Button size="sm" cue="tap" onClick={data.canUpdate ? update : copyCommand}>
              {data.canUpdate ? t("layout.update.update") : t("common.actions.copyCommand")}
            </Button>
          )}
        </div>
      </div>
    </Popover>
  );
}
