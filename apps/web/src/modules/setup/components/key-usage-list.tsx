import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { agentLogo } from "@/modules/activity/utils/agent-logo";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { AGENT_POLL_MS, CURSOR_KEY_PREFIX } from "@/modules/setup/constants/setup.constants";
import { keyUsage, usageSummary } from "@/modules/setup/utils/key-usage";
import { AgentCheckRow } from "./agent-check-row";
import { ClientLogo } from "./client-logo";

export function KeyUsageList() {
  const t = useT();
  const {
    data: apiKeys,
    isPending,
    isError,
    refetch,
  } = useQuery({ ...ownApiKeysQuery(), refetchInterval: AGENT_POLL_MS });
  const usage = keyUsage(apiKeys);
  const waiting = !usage.some(({ lastRequest }) => lastRequest !== null);

  if (isPending) return <div className="h-16 rounded-xl bg-panel" aria-busy="true" />;
  if (isError)
    return (
      <button
        type="button"
        className="min-h-11 rounded-xl bg-panel p-4 text-left text-[13px] text-destructive"
        onClick={() => refetch()}
      >
        {t("setup.agents.loadError")}
      </button>
    );

  const status = (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-sm font-semibold">{t("setup.agents.usage")}</span>
      <span aria-live="polite" className="text-[13px] text-muted-foreground">
        {waiting ? t("setup.agents.waiting") : usageSummary(t, usage)}
      </span>
    </div>
  );

  if (!usage.length) return null;

  return (
    <details className="group rounded-xl bg-panel px-4 @2xl:px-5">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/25 [&::-webkit-details-marker]:hidden">
        {status}
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={16}
          strokeWidth={1.7}
          className="text-muted-foreground transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <ul className="flex flex-col gap-2 pb-4">
        <AnimatePresence initial={false}>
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
              state={lastRequest ? "ok" : "idle"}
              stateLabel={t(lastRequest ? "setup.agents.stateUsed" : "setup.agents.stateUnused")}
            />
          ))}
        </AnimatePresence>
      </ul>
    </details>
  );
}
