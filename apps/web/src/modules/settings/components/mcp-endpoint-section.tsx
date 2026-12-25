import { ArrowUpRight01Icon, Link01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { PanelSetupIcon } from "@/components/layout/panel-icons";
import { buttonVariants } from "@/components/ui/action/button";
import { CopyButton } from "@/components/ui/action/copy-button";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { HOSTED_AGENTS_DOCS_URL, LOCAL_HOSTNAMES, MCP_PATH } from "@/modules/settings/constants/settings.constants";
import { SettingsGroup } from "./settings-group";
import { SettingsRow } from "./settings-row";

export function McpEndpointSection() {
  const t = useT();
  const endpoint = `${window.location.origin}${MCP_PATH}`;
  const local = LOCAL_HOSTNAMES.includes(window.location.hostname);

  return (
    <SettingsGroup
      title={t("settings.agents.title")}
      footer={
        local && (
          <>
            {t("settings.endpoint.hostedHint")}{" "}
            <a
              href={HOSTED_AGENTS_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-foreground underline-offset-4 hover:underline"
            >
              {t("settings.endpoint.hostedLink")}
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} strokeWidth={2} className="text-muted-foreground" />
            </a>
          </>
        )
      }
    >
      <SettingsRow
        icon={Link01Icon}
        color="purple"
        title={t(local ? "settings.endpoint.labelLocal" : "settings.endpoint.label")}
        detail={<span className="font-mono text-[11.5px]">{endpoint}</span>}
      >
        <CopyButton value={endpoint} label={t("settings.endpoint.copy")} />
      </SettingsRow>
      <SettingsRow
        icon={PanelSetupIcon}
        color="gray"
        title={t("settings.agents.connect")}
        detail={t("settings.agents.hint")}
      >
        <Link
          to="/setup"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-11 bg-foreground/[0.06] text-foreground sm:h-8",
          )}
        >
          {t("settings.agents.setup")}
        </Link>
      </SettingsRow>
    </SettingsGroup>
  );
}
