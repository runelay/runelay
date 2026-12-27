import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";
import type { SetupClient } from "@/modules/setup/constants/setup.constants";
import { useSetupProgress } from "@/modules/setup/hooks/use-setup-progress";
import { addSetupMark } from "@/modules/setup/stores/setup-marks.store";
import { ClientBranches } from "./client-branches";
import { ConnectionResult } from "./connection-result";
import { KeyUsageList } from "./key-usage-list";
import { WorkspaceOptions } from "./workspace-options";

export interface SetupGuideProps {
  selected?: SetupClient;
  onSelect: (agent?: SetupClient) => void;
}

export function SetupGuide({ selected, onSelect }: SetupGuideProps) {
  const t = useT();
  const navigate = useNavigate();
  const { data: me } = useSuspenseQuery(meQuery);
  const progress = useSetupProgress(me.organization.id);
  const { scope, guideFinished } = progress;
  const [restart, setRestart] = useState<"test" | "start" | null>(null);
  const leave = () => {
    if (!guideFinished) {
      addSetupMark(scope, "agents");
      void navigate({ to: "/overview" });
      return;
    }
    setRestart(null);
    onSelect();
  };
  const finish = () => {
    addSetupMark(scope, "finished");
    setRestart(null);
    onSelect();
  };
  if (me.organization.role === "viewer")
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-panel p-5 text-sm">
        <p className="flex-1 text-muted-foreground">{t("apiKeys.viewer")}</p>
        <Button variant="ghost" onClick={() => navigate({ to: "/overview" })}>
          {t("setup.done.overview")}
        </Button>
      </div>
    );
  if (guideFinished && !selected && !restart)
    return (
      <div className="@container flex flex-col gap-5">
        <ConnectionResult onStart={(retry) => setRestart(retry ? "test" : "start")} />
        <WorkspaceOptions progress={progress} />
        <KeyUsageList />
      </div>
    );
  return (
    <div className="@container">
      <ClientBranches
        key={scope}
        selected={selected}
        onSelect={onSelect}
        returning={guideFinished}
        retry={restart === "test"}
        onFinish={finish}
        onLeave={leave}
      />
    </div>
  );
}
