import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/action/button";
import { CopyButton } from "@/components/ui/action/copy-button";
import { useT } from "@/lib/i18n";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { AGENT_POLL_MS } from "@/modules/setup/constants/setup.constants";

export function TestConnection({ onFinish }: { onFinish: () => void }) {
  const t = useT();
  const { data, isError, refetch } = useQuery({
    ...onboardingQuery,
    select: (report) => report.steps.some((step) => step.id === "agent" && step.done),
    refetchInterval: AGENT_POLL_MS,
  });
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold tracking-tight text-balance">{t("setup.guide.test")}</h2>
      <p className="text-[13px] text-pretty text-muted-foreground">{t("setup.guide.testBody")}</p>
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 py-1.5 pr-1.5 pl-3 text-[13px]">
        <span className="min-w-0 flex-1 basis-52 select-text">{t("setup.agents.prompt")}</span>
        <CopyButton withText value={t("setup.agents.prompt")} label={t("setup.agents.copyPrompt")} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isError ? (
          <Button size="sm" variant="ghost" onClick={() => refetch()}>
            {t("setup.guide.retry")}
          </Button>
        ) : (
          <span role="status" className="text-xs text-muted-foreground">
            {t(data ? "setup.guide.success" : "setup.guide.waiting")}
          </span>
        )}
        <Button size="lg" className="ml-auto min-h-10" onClick={onFinish}>
          {t("setup.guide.finish")}
        </Button>
      </div>
    </div>
  );
}
