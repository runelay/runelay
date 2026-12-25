import { Robot01Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { AGENT_ITEMS_VISIBILITIES, agentSettingsQuery } from "@/modules/settings/api/agent-settings.api";
import { useUpdateAgentSettings } from "@/modules/settings/hooks/use-update-agent-settings";
import { SettingsGroup } from "./settings-group";
import { SettingsRow } from "./settings-row";

export function AgentItemsSetting() {
  const t = useT();
  const { data: settings } = useQuery(agentSettingsQuery);
  const update = useUpdateAgentSettings();

  if (!settings) return null;

  const { agentItemsVisibility: visibility } = settings;

  return (
    <SettingsGroup title={t("settings.preferences.agents")}>
      <SettingsRow
        icon={Robot01Icon}
        color="green"
        title={t("settings.preferences.agentItems.title")}
        detail={t(`settings.preferences.agentItems.${visibility}Description`)}
        stacked
      >
        <Select
          options={AGENT_ITEMS_VISIBILITIES.map((value) => ({
            value,
            label: t(`settings.preferences.agentItems.${value}`),
          }))}
          value={visibility}
          onChange={(agentItemsVisibility) => update.mutate({ agentItemsVisibility })}
          label={t("settings.preferences.agentItems.title")}
          className="h-11 bg-background sm:h-8 sm:w-52"
        />
      </SettingsRow>
    </SettingsGroup>
  );
}
