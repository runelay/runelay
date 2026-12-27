import { PlugSocketIcon, RefreshIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { useAgentSetup } from "@/modules/setup/hooks/use-agent-setup";
import type { RunelayDesktopBridge } from "@/types/runelay-desktop";
import { AgentChecklist } from "./agent-checklist";
import { SetupErrorNotice } from "./setup-error-notice";

export function DesktopSetup({ bridge, onTest }: { bridge: RunelayDesktopBridge; onTest: () => void }) {
  const t = useT();
  const { progress, running, checking, checkFailed, error, run, recheck, openPaths } = useAgentSetup(bridge);
  const { failed } = progress;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t("setup.desktop.agents.title")}</h2>
        <p className="text-[13px] text-pretty text-muted-foreground">{t("setup.desktop.agents.description")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="lg"
          className="min-h-11 @2xl:min-h-9"
          disabled={running}
          loading={running && !checking}
          onClick={run}
        >
          <HugeiconsIcon icon={PlugSocketIcon} strokeWidth={1.7} />
          {t("setup.desktop.agents.action")}
        </Button>
        {bridge.doctor && (
          <Button
            variant="ghost"
            className="min-h-11 @2xl:min-h-9"
            disabled={running}
            loading={checking}
            onClick={recheck}
          >
            <HugeiconsIcon icon={RefreshIcon} strokeWidth={1.7} />
            {t("setup.desktop.agents.recheck")}
          </Button>
        )}
      </div>
      {running && (
        <p role="status" className="text-[13px] text-muted-foreground">
          {t(`setup.desktop.steps.${checking ? "doctor" : (progress.step ?? "preparing")}`)}
        </p>
      )}
      {error && !running && <SetupErrorNotice error={error} onRetry={checkFailed ? recheck : run} />}
      {!error && !running && failed.length > 0 && (
        <p role="alert" className="text-[13px] text-warning">
          {t("setup.desktop.partial", { steps: failed.map((step) => t(`setup.desktop.failure.${step}`)).join(", ") })}
        </p>
      )}
      {!error && (progress.settled || progress.agents.length > 0) && (
        <AgentChecklist {...progress} running={running} onRetry={run} onOpenPaths={openPaths} />
      )}
      {!running &&
        !error &&
        progress.settled &&
        progress.agents.some((agent) => agent.detected && agent.mcpRegistered) && (
          <Button className="min-h-10 self-end" onClick={onTest}>
            {t("setup.guide.test")}
          </Button>
        )}
    </div>
  );
}
