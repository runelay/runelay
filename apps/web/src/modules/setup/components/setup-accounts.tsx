import { Login01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PanelCatalogIcon } from "@/components/layout/panel-icons";
import { Button, buttonVariants } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { sourcesSummaryQuery } from "@/modules/sources/api/sources.api";

interface SetupAccountsProps {
  reloginCount: number;
  ready: boolean;
  done: boolean;
  onSkip: () => void;
}

export function SetupAccounts({ reloginCount, ready, done, onSkip }: SetupAccountsProps) {
  const t = useT();
  const { data } = useQuery(sourcesSummaryQuery);
  const description =
    reloginCount > 0
      ? t.plural("setup.reloginPending", reloginCount)
      : ready
        ? t("setup.sourcesReady")
        : data?.total
          ? t("setup.sourcesNotReady")
          : t("setup.steps.accounts.description");
  return (
    <section className="flex w-full flex-col gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[13px] text-pretty text-muted-foreground">
          {description}{" "}
          {reloginCount > 0 && (
            <Link to="/connectors" search={{ tab: "catalog" }} className="text-foreground underline underline-offset-4">
              {t("setup.openCatalog")}
            </Link>
          )}
        </p>
      </div>
      <div className="flex flex-col gap-2 @sm:flex-row @sm:flex-wrap @sm:items-center @sm:justify-between">
        {reloginCount > 0 ? (
          <Link to="/connectors/reconnect" className={buttonVariants({ size: "sm" })}>
            <HugeiconsIcon icon={Login01Icon} strokeWidth={1.6} />
            {t("setup.relogin")}
          </Link>
        ) : (
          <Link to="/connectors" search={{ tab: "catalog" }} className={buttonVariants({ size: "sm" })}>
            <HugeiconsIcon icon={PanelCatalogIcon} strokeWidth={1.6} />
            {t("setup.openCatalog")}
          </Link>
        )}
        {(!done || reloginCount > 0) && (
          <Button variant="ghost" size="sm" onClick={onSkip}>
            {t(reloginCount ? "reconnect.banner.dismissAll" : "setup.later")}
          </Button>
        )}
      </div>
    </section>
  );
}
