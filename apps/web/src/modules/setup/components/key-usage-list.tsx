import { useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { agentLogo } from "@/modules/activity/utils/agent-logo";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { AGENT_POLL_MS, CURSOR_KEY_PREFIX } from "@/modules/setup/constants/setup.constants";
import { keyUsage } from "@/modules/setup/utils/key-usage";
import { AgentCheckRow } from "./agent-check-row";
import { ClientLogo } from "./client-logo";

export function KeyUsageList() {
  const t = useT();
  const { data: apiKeys } = useQuery({ ...ownApiKeysQuery(), refetchInterval: AGENT_POLL_MS });
  const usage = keyUsage(apiKeys);
  const waiting = !usage.some(({ lastRequest }) => lastRequest !== null);

  return (
    <ul aria-live="polite" className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {waiting && (
          <AgentCheckRow
            key="waiting"
            leading={<ClientLogo logo={null} />}
            title={t("setup.agents.waiting")}
            detail={t("setup.agents.waitingHint")}
            state="pending"
            stateLabel={t("setup.agents.stateUnused")}
          />
        )}
        {usage.map(({ id, name, lastRequest }) => (
          <AgentCheckRow
            key={id}
            leading={<ClientLogo logo={agentLogo(name)} />}
            title={t("setup.agents.keyNamed", { name })}
            detail={[
              lastRequest
                ? t("setup.agents.keyUsed", { when: formatRelative(lastRequest) })
                : t("setup.agents.keyUnused"),
              lastRequest && name.startsWith(CURSOR_KEY_PREFIX) && t("setup.agents.cursorRules"),
            ]
              .filter(Boolean)
              .join(" ")}
            state={lastRequest ? "ok" : "pending"}
            stateLabel={t(lastRequest ? "setup.agents.stateUsed" : "setup.agents.stateUnused")}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
