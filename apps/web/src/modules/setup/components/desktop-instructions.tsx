import { ArrowRight02Icon, ComputerIcon, Download04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/action/button";
import { CopyButton } from "@/components/ui/action/copy-button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { useT } from "@/lib/i18n";
import { DESKTOP_DOWNLOAD_URL, desktopConnectLink } from "@/modules/system/api/system.api";

interface DesktopInstructionsProps {
  install: boolean;
  next: () => void;
  terminal: () => void;
}

export function DesktopInstructions({ install, next, terminal }: DesktopInstructionsProps) {
  const t = useT();
  const [launched, setLaunched] = useState(false);
  const { origin, host, hostname, protocol } = window.location;
  const mobile =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent));
  const secure = protocol === "https:";
  const manualAddress =
    !secure && (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".ts.net"));
  const unsupported = !secure && !manualAddress;
  const showLink = install || secure;
  const description = mobile
    ? t("setup.guide.mobile")
    : unsupported
      ? t("setup.guide.unsupported")
      : install
        ? t(launched ? "setup.guide.afterDownload" : "setup.guide.installBody")
        : manualAddress
          ? t("setup.guide.local")
          : t("setup.guide.connectBody", { host });
  const launch = showLink && (
    <a
      key="launch"
      href={install ? DESKTOP_DOWNLOAD_URL : desktopConnectLink(origin)}
      target={install ? "_blank" : undefined}
      rel="noreferrer"
      onClick={() => setLaunched(true)}
      className={buttonVariants({ variant: launched ? "ghost" : "default", size: "lg", className: "min-h-10" })}
    >
      <HugeiconsIcon icon={install ? Download04Icon : ComputerIcon} strokeWidth={1.7} />
      {t(install ? (launched ? "setup.guide.again" : "setup.guide.download") : "setup.guide.open")}
    </a>
  );
  const advance = (
    <Button
      key="advance"
      size="lg"
      className="min-h-10"
      variant={showLink && !launched ? "ghost" : "default"}
      onClick={next}
    >
      {t(install ? "setup.guide.installed" : "setup.guide.connected")}
      <HugeiconsIcon icon={ArrowRight02Icon} strokeWidth={1.7} />
    </Button>
  );
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold tracking-tight text-balance">
        {t(install ? "setup.guide.install" : "setup.guide.connect")}
      </h2>
      <p className="text-sm leading-relaxed text-pretty text-muted-foreground [overflow-wrap:anywhere]">
        {description}
      </p>
      {!install && manualAddress && !mobile && <CommandBlock value={origin} label={t("setup.guide.copyLink")} />}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {mobile ? (
          <CopyButton withText value={window.location.href} label={t("setup.guide.copyLink")} />
        ) : unsupported ? (
          <Button onClick={terminal}>{t("setup.guide.cli")}</Button>
        ) : launched ? (
          [launch, advance]
        ) : (
          [advance, launch]
        )}
      </div>
    </div>
  );
}
