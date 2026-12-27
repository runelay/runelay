import { ArrowLeft02Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { m, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MANUAL_CLIENT, MANUAL_SNIPPETS, type SetupClient } from "@/modules/setup/constants/setup.constants";
import { useManualKeys } from "@/modules/setup/hooks/use-manual-keys";
import { ClientConfig } from "./client-config";
import { ConnectionMenu } from "./connection-menu";
import { DesktopInstructions } from "./desktop-instructions";
import { DesktopSetup } from "./desktop-setup";
import { ManualAgentPanel } from "./manual-agent-panel";
import type { SetupGuideProps } from "./setup-guide";
import { TerminalSetup } from "./terminal-setup";
import { TestConnection } from "./test-connection";

interface ClientBranchesProps extends SetupGuideProps {
  returning: boolean;
  retry: boolean;
  onFinish: () => void;
  onLeave: () => void;
}

export function ClientBranches({ selected, onSelect, returning, retry, onFinish, onLeave }: ClientBranchesProps) {
  const t = useT();
  const manualKeys = useManualKeys();
  const reduce = useReducedMotion();
  const bridge = window.runelayDesktop;
  const [installed, setInstalled] = useState(retry);
  const [testing, setTesting] = useState(retry);
  const active = MANUAL_SNIPPETS.find((entry) => entry.client === selected);
  const isWeb = !selected && !bridge?.setupAgents;
  const total = isWeb ? 3 : 2;
  const n = testing ? total : isWeb && installed ? 2 : 1;
  const choose = (value?: SetupClient) => {
    setTesting(false);
    onSelect(value);
  };
  const back = () => {
    if (testing) setTesting(false);
    else if (selected) choose();
    else if (isWeb && installed) setInstalled(false);
    else onLeave();
  };
  const test = () => setTesting(true);
  const canTest = selected && (selected === "terminal" || manualKeys.keyOf(selected));
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-xl bg-panel p-5 @lg:p-6">
      <header className="-mt-1 -mr-1.5 flex min-h-8 items-center gap-2">
        {(n > 1 || !isWeb || returning) && (
          <IconAction
            icon={ArrowLeft02Icon}
            label={t("setup.guide.back")}
            className="-ml-2 size-10 @lg:size-8"
            onClick={back}
          />
        )}
        <span aria-live="polite" className="text-xs font-medium text-muted-foreground">
          {t("setup.guide.progress", { n, total })}
        </span>
        <div aria-hidden className="ml-auto flex gap-1">
          {Array.from({ length: total }, (_, i) => i + 1).map((position) => (
            <span
              key={position}
              className={cn(
                "h-1 w-4 rounded-full transition-colors @lg:w-6",
                position <= n ? "bg-foreground" : "bg-foreground/10",
              )}
            />
          ))}
        </div>
        <ConnectionMenu selected={selected} onSelect={choose} returning={returning} onLeave={onLeave} />
      </header>
      {bridge?.setupAgents && (
        <div hidden={Boolean(selected) || testing}>
          <DesktopSetup bridge={bridge} onTest={test} />
        </div>
      )}
      {(testing || selected || isWeb) && (
        <m.div
          key={testing ? "test" : (selected ?? n)}
          className="flex min-w-0 flex-col gap-4"
          initial={{ opacity: 0, y: reduce ? 0 : 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
        >
          {testing ? (
            <TestConnection onFinish={onFinish} />
          ) : isWeb ? (
            <DesktopInstructions
              install={!installed}
              next={() => (installed ? test() : setInstalled(true))}
              terminal={() => choose("terminal")}
            />
          ) : active ? (
            <ClientConfig snippet={active} manualKeys={manualKeys} />
          ) : selected === MANUAL_CLIENT ? (
            <ManualAgentPanel manualKeys={manualKeys} />
          ) : (
            <TerminalSetup />
          )}
          {!testing && canTest && (
            <Button className="min-h-10 self-end" onClick={test}>
              {t("setup.guide.connected")}
              <HugeiconsIcon icon={ArrowRight02Icon} strokeWidth={1.7} />
            </Button>
          )}
        </m.div>
      )}
    </section>
  );
}
