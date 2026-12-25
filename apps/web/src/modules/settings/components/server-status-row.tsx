import { Pulse01Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { versionQuery } from "@/modules/system/api/system.api";
import { SettingsRow } from "./settings-row";

export function ServerStatusRow() {
  const { data: version, isError } = useQuery(versionQuery);
  const t = useT();

  const description = version ? (
    version.updateAvailable && version.latest ? (
      t("settings.server.versionWithUpdate", { current: version.current, latest: version.latest })
    ) : (
      t("settings.server.version", { current: version.current })
    )
  ) : isError ? (
    t("settings.server.noResponse")
  ) : (
    <TextBone className="w-20" />
  );

  return (
    <SettingsRow
      icon={Pulse01Icon}
      color={isError && !version ? "red" : "green"}
      title={t("settings.server.status")}
      detail={description}
    >
      {version || isError ? (
        <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <span aria-hidden className={cn("size-2 rounded-full", version ? "bg-success" : "bg-destructive")} />
          {version ? t("settings.server.online") : t("settings.server.offline")}
        </span>
      ) : (
        <TextBone className="w-14 text-[13px]" />
      )}
    </SettingsRow>
  );
}
