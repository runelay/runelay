import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { m, useReducedMotion } from "motion/react";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { MCP_PATH } from "@/modules/settings/constants/settings.constants";
import { KEY_PLACEHOLDER, type MANUAL_SNIPPETS } from "@/modules/setup/constants/setup.constants";
import type { ManualKeys } from "@/modules/setup/hooks/use-manual-keys";
import { ClientLogo } from "./client-logo";

interface ClientConfigProps {
  snippet: (typeof MANUAL_SNIPPETS)[number];
  manualKeys: ManualKeys;
}

export function ClientConfig({ snippet, manualKeys }: ClientConfigProps) {
  const t = useT();
  const reduce = useReducedMotion();
  const { client, file, logo } = snippet;
  const key = manualKeys.keyOf(client);
  const url = `${window.location.origin}${MCP_PATH}`;

  return (
    <m.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? UI_REDUCED_MOTION : UI_SPRING}
      className="flex min-w-0 flex-col gap-4"
    >
      <h2 className="flex items-center gap-2.5 text-base font-semibold">
        <ClientLogo logo={logo} className="size-5" />
        {client}
      </h2>
      {key ? (
        <p className="text-[13px] text-pretty text-muted-foreground">
          {t("setup.agentKey.onceNote", { client })}{" "}
          <Link to="/api-keys" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("setup.desktop.manual.keysLink")}
          </Link>
          .
        </p>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <p className="text-[13px] text-pretty text-muted-foreground">
            {t("setup.agentKey.preview", { client, placeholder: KEY_PLACEHOLDER })}
          </p>
          {manualKeys.failedOf(client) && (
            <p role="alert" className="text-xs text-destructive">
              {t("setup.agentKey.failed")}
            </p>
          )}
          <Button
            className="min-h-11 @2xl:min-h-8"
            loading={manualKeys.pendingOf(client)}
            loadingText={t("setup.agentKey.creating", { client })}
            onClick={() => manualKeys.generate({ client, name: client })}
          >
            <HugeiconsIcon icon={RailKeyIcon} strokeWidth={1.6} />
            {t("setup.agentKey.create", { client })}
          </Button>
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="text-[13px] font-medium [overflow-wrap:anywhere]">
          {file === "terminal" ? t("setup.agents.commandLabel") : t("setup.agents.file", { file })}
        </h3>
        <CommandBlock
          value={snippet.build(url, key ?? KEY_PLACEHOLDER)}
          secret={key}
          label={t(key ? "setup.copyClientConfig" : "setup.copyClientExample", { client })}
        />
      </div>
    </m.div>
  );
}
