import { Login01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PanelCatalogIcon } from "@/components/layout/panel-icons";
import { buttonVariants } from "@/components/ui/action/button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { useT } from "@/lib/i18n";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { SETUP_COMMAND } from "@/modules/api-keys/constants/client-snippets.constants";
import { meQuery } from "@/modules/auth/api/session.api";
import { StartupCard } from "@/modules/settings/components/startup-card";
import { useManualKeys } from "@/modules/setup/hooks/use-manual-keys";
import { useSetupProgress } from "@/modules/setup/hooks/use-setup-progress";
import type { SetupStepId } from "@/modules/setup/types/setup.types";
import { keyUsage, usageSummary } from "@/modules/setup/utils/key-usage";
import { sourcesSummaryQuery } from "@/modules/sources/api/sources.api";
import { useCloudServer } from "@/modules/system/hooks/use-cloud-server";
import { AdvancedAgentSetup } from "./advanced-agent-setup";
import { CloudDesktopCard } from "./cloud-desktop-card";
import { DesktopSetup } from "./desktop-setup";
import { KeyUsageList } from "./key-usage-list";
import { SetupDone } from "./setup-done";
import { SetupProgress } from "./setup-progress";
import { TimelineStep } from "./timeline-step";

export function SetupGuide() {
  const { data: me } = useSuspenseQuery(meQuery);
  const bridge = window.runelayDesktop;
  if (bridge?.setupAgents && me.organization.role !== "viewer") return <DesktopSetup bridge={bridge} />;
  return <BrowserSetupGuide />;
}

function BrowserSetupGuide() {
  const t = useT();
  const { data: me } = useSuspenseQuery(meQuery);
  const {
    steps,
    activeId,
    markDone,
    toggle,
    keepOpen,
    reloginCount,
    usedKeys,
    sourceReady,
    completed,
    total,
    finished,
  } = useSetupProgress(me.organization.id);
  const manualKeys = useManualKeys();
  const bridge = window.runelayDesktop;
  const { data: sourcesSummary } = useQuery(sourcesSummaryQuery);
  const connectedSources = sourcesSummary?.total ?? 0;
  const { data: apiKeys } = useQuery(ownApiKeysQuery());
  const agentsSummary = usageSummary(t, keyUsage(apiKeys));
  const cloud = useCloudServer() && !bridge;

  const content: Record<SetupStepId, { body?: ReactNode; action?: ReactNode }> = {
    desktop: {
      body: bridge && <StartupCard bridge={bridge} onToggle={() => keepOpen("desktop")} />,
    },
    agents: {
      body:
        me.organization.role === "viewer" ? (
          <p className="text-sm text-muted-foreground">{t("apiKeys.viewer")}</p>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("setup.agents.commandLabel")}</span>
              <CommandBlock value={SETUP_COMMAND(window.location.origin)} label={t("setup.agents.copyCommand")} />
              <span className="text-xs text-pretty text-muted-foreground">{t("setup.agents.commandCaption")}</span>
            </div>
            <KeyUsageList />
            <AdvancedAgentSetup manualKeys={manualKeys} />
          </div>
        ),
    },
    accounts: {
      body:
        reloginCount > 0 ? (
          <p className="flex max-w-prose items-center gap-2 text-[13px] text-pretty text-foreground">
            <span className="size-2 shrink-0 rounded-full bg-warning" />
            {t.plural("setup.reloginPending", reloginCount)}
          </p>
        ) : (
          connectedSources > 0 && (
            <p className="max-w-prose text-[13px] text-pretty text-muted-foreground">
              {t(sourceReady ? "setup.sourcesReady" : "setup.sourcesNotReady")}
            </p>
          )
        ),
      action: (
        <>
          {reloginCount > 0 && (
            <Link to="/connectors/reconnect" className={buttonVariants({ size: "sm" })}>
              <HugeiconsIcon icon={Login01Icon} strokeWidth={1.6} />
              {t("setup.relogin")}
            </Link>
          )}
          <Link
            to="/connectors"
            search={{ tab: "catalog" }}
            className={buttonVariants({ variant: reloginCount > 0 ? "glass" : "default", size: "sm" })}
          >
            <HugeiconsIcon icon={PanelCatalogIcon} strokeWidth={1.6} />
            {t("setup.openCatalog")}
          </Link>
        </>
      ),
    },
  };

  return (
    <div className="flex flex-col gap-6">
      <SetupProgress completed={completed} total={total} />
      {finished && <SetupDone keys={usedKeys} />}
      {cloud && <CloudDesktopCard />}
      <ol className="flex flex-col">
        {steps.map((step, index) => (
          <TimelineStep
            key={step.id}
            step={step}
            open={activeId === step.id}
            last={index === steps.length - 1}
            onToggle={() => toggle(step.id)}
            onSkip={() => markDone(step.id)}
            summary={step.id === "agents" ? agentsSummary : undefined}
            body={content[step.id].body}
            action={content[step.id].action}
          />
        ))}
      </ol>
    </div>
  );
}
