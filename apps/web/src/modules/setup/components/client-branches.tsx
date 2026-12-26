import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { useT } from "@/lib/i18n";
import { CLIENT_SNIPPETS } from "@/modules/api-keys/constants/client-snippets.constants";
import { MCP_PATH } from "@/modules/settings/constants/settings.constants";
import { KEY_PLACEHOLDER, TIMELINE_EASE } from "@/modules/setup/constants/setup.constants";
import type { ManualKeys } from "@/modules/setup/hooks/use-manual-keys";
import { ClientChip } from "./client-chip";

const FORK = "M1 0 C1 14, 8 20, 24 20";

const MANUAL_SNIPPETS = CLIENT_SNIPPETS.filter((snippet) => !("labelKey" in snippet));

interface ClientBranchesProps {
  manualKeys: ManualKeys;
}

export function ClientBranches({ manualKeys }: ClientBranchesProps) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(null);
  const url = `${window.location.origin}${MCP_PATH}`;
  const labelOf = (snippet: (typeof CLIENT_SNIPPETS)[number]) =>
    "labelKey" in snippet ? t(snippet.labelKey) : snippet.client;
  const active = MANUAL_SNIPPETS.find((snippet) => snippet.client === selected);

  const activeKey = active ? manualKeys.keyOf(active.client) : null;

  return (
    <div className="relative pl-8">
      <svg aria-hidden viewBox="0 0 26 22" className="absolute top-0 left-0 h-[22px] w-[26px] overflow-visible">
        <m.path
          d={FORK}
          fill="none"
          strokeWidth="1"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55, ease: TIMELINE_EASE, delay: 0.1 }}
          className="stroke-foreground/40"
        />
      </svg>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {MANUAL_SNIPPETS.map((snippet, order) => (
            <ClientChip
              key={snippet.client}
              client={labelOf(snippet)}
              logo={snippet.logo}
              order={order}
              selected={selected === snippet.client}
              onSelect={() => setSelected(snippet.client)}
            />
          ))}
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {active && (
            <m.div
              key={active.client}
              initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -4, filter: "blur(4px)" }}
              transition={{ duration: 0.35, ease: TIMELINE_EASE }}
              className="flex flex-col gap-1.5"
            >
              <span className="text-xs text-muted-foreground">
                {"fileKey" in active ? t(active.fileKey) : active.file}
              </span>
              <CommandBlock
                value={active.build(url, activeKey ?? KEY_PLACEHOLDER)}
                secret={activeKey}
                label={t(activeKey ? "setup.copyClientConfig" : "setup.copyClientExample", {
                  client: labelOf(active),
                })}
              />
              {activeKey ? (
                <span className="text-xs text-pretty text-muted-foreground">
                  {t("setup.agentKey.onceNote", { client: labelOf(active) })}{" "}
                  <Link to="/api-keys" className="font-medium text-foreground underline-offset-4 hover:underline">
                    {t("setup.desktop.manual.keysLink")}
                  </Link>
                  .
                </span>
              ) : (
                <>
                  <span className="text-xs text-pretty text-muted-foreground">
                    {t("setup.agentKey.preview", { client: labelOf(active), placeholder: KEY_PLACEHOLDER })}
                  </span>
                  {manualKeys.failedOf(active.client) && (
                    <p role="alert" className="text-xs text-pretty text-destructive">
                      {t("setup.agentKey.failed")}
                    </p>
                  )}
                  <Button
                    size="sm"
                    className="cursor-pointer self-start"
                    loading={manualKeys.pendingOf(active.client)}
                    loadingText={t("setup.agentKey.creating", { client: labelOf(active) })}
                    onClick={() => manualKeys.generate({ client: active.client, name: labelOf(active) })}
                  >
                    <HugeiconsIcon icon={RailKeyIcon} strokeWidth={1.6} />
                    {t("setup.agentKey.create", { client: labelOf(active) })}
                  </Button>
                </>
              )}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
