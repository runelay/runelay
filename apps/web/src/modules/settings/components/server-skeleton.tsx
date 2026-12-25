import { AnalyticsUpIcon, Globe02Icon, Pulse01Icon } from "@hugeicons/core-free-icons";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { McpEndpointSection } from "./mcp-endpoint-section";
import { SettingsGroup } from "./settings-group";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";

export function ServerSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("settings.pages.server.title")} description={t("settings.pages.server.description")}>
      <SettingsGroup title={t("settings.server.overviewTitle")}>
        <SettingsRow
          icon={Globe02Icon}
          color="blue"
          title={t("settings.server.address")}
          detail={window.location.origin}
        >
          <IconBone />
        </SettingsRow>
        <SettingsRow
          icon={Pulse01Icon}
          color="green"
          title={t("settings.server.status")}
          detail={<TextBone className="w-20" />}
        >
          <TextBone className="w-14 text-[13px]" />
        </SettingsRow>
        <SettingsRow
          icon={AnalyticsUpIcon}
          color="orange"
          title={t("settings.server.telemetry")}
          detail={t("settings.server.telemetryDescription")}
        >
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
      </SettingsGroup>
      <McpEndpointSection />
    </SettingsPageSkeleton>
  );
}
