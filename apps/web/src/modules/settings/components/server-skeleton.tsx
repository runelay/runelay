import { ComputerTerminal01Icon, ServerStack01Icon } from "@hugeicons/core-free-icons";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SettingsPageSkeleton } from "./settings-page-skeleton";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export function ServerSkeleton() {
  const t = useT();

  return (
    <SettingsPageSkeleton title={t("settings.pages.server.title")} description={t("settings.pages.server.description")}>
      <SettingsSection icon={ServerStack01Icon} title={t("settings.server.overviewTitle")}>
        <SettingsRow label={t("settings.server.address")} description={window.location.origin}>
          <IconBone />
        </SettingsRow>
        <SettingsRow label={t("settings.server.status")} description={<TextBone className="w-40" />}>
          <TextBone className="w-16 text-[13px]" />
        </SettingsRow>
        <SettingsRow label={t("settings.server.telemetry")} description={t("settings.server.telemetryDescription")}>
          <Skeleton className="h-6 w-10 rounded-full" />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection icon={ComputerTerminal01Icon} title={t("settings.agents.title")}>
        <div className="flex flex-col gap-1.5">
          <TextBone className="w-32 text-[13px]" />
          <Skeleton className="h-10 rounded-lg bg-muted/60" />
        </div>
        <TextBone className="w-72 text-[13px]" />
      </SettingsSection>
    </SettingsPageSkeleton>
  );
}
