import { Robot01Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { Switch } from "@/components/ui/form/switch";
import { useT } from "@/lib/i18n";
import { SecretBox } from "@/modules/secrets/components/secret-box";
import { agentSettingsQuery } from "@/modules/settings/api/agent-settings.api";
import { SettingsRow } from "@/modules/settings/components/settings-row";
import { useUpdateAgentSettings } from "@/modules/settings/hooks/use-update-agent-settings";

export function AgentGovernanceSetting() {
  const t = useT();
  const { data: settings } = useQuery(agentSettingsQuery);
  const update = useUpdateAgentSettings();

  if (!settings) return null;

  const { agentGovernance, canManageGovernance } = settings;

  return (
    <SecretBox>
      <SettingsRow
        icon={Robot01Icon}
        color="purple"
        title={t("policies.agents.title")}
        detail={t(agentGovernance ? "policies.agents.on" : "policies.agents.off")}
      >
        <Switch
          checked={agentGovernance}
          disabled={!canManageGovernance}
          disabledReason={t("policies.agents.readOnly")}
          label={t("policies.agents.title")}
          onCheckedChange={(next) => update.mutate({ agentGovernance: next })}
        />
      </SettingsRow>
    </SecretBox>
  );
}
