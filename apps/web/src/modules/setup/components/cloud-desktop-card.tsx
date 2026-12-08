import { ComputerIcon, Download04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { buttonVariants } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { DESKTOP_DOWNLOAD_URL, desktopConnectLink } from "@/modules/system/api/system.api";

export function CloudDesktopCard() {
  const t = useT();

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-panel p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{t("setup.cloudDesktop.title")}</h2>
        <p className="max-w-prose text-[13px] text-pretty text-muted-foreground">
          {t("setup.cloudDesktop.description")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a href={desktopConnectLink(window.location.origin)} className={buttonVariants({ size: "sm" })}>
          <HugeiconsIcon icon={ComputerIcon} strokeWidth={1.6} />
          {t("setup.cloudDesktop.open")}
        </a>
        <a
          href={DESKTOP_DOWNLOAD_URL}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <HugeiconsIcon icon={Download04Icon} strokeWidth={1.6} />
          {t("setup.cloudDesktop.download")}
        </a>
      </div>
    </section>
  );
}
