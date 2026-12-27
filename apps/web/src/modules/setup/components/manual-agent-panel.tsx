import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { createApiKeySchema } from "@runelay/shared";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { type FormEvent, useState } from "react";
import { RailKeyIcon } from "@/components/layout/rail-icons";
import { Button } from "@/components/ui/action/button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { UI_REDUCED_MOTION, UI_SPRING } from "@/components/ui/display/spring";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { useT } from "@/lib/i18n";
import { MCP_PATH } from "@/modules/settings/constants/settings.constants";
import { GUIDES_URL, MANUAL_CLIENT } from "@/modules/setup/constants/setup.constants";
import type { ManualKeys } from "@/modules/setup/hooks/use-manual-keys";

const mcpConfig = (url: string, key: string) =>
  JSON.stringify({ mcpServers: { runelay: { url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2);

export function ManualAgentPanel({ manualKeys }: { manualKeys: ManualKeys }) {
  const t = useT();
  const reduce = useReducedMotion();
  const spring = reduce ? UI_REDUCED_MOTION : UI_SPRING;
  const [name, setName] = useState(() => t("setup.desktop.manual.defaultName"));
  const parsed = createApiKeySchema.safeParse({ name });
  const url = `${window.location.origin}${MCP_PATH}`;

  const key = manualKeys.keyOf(MANUAL_CLIENT);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.success) manualKeys.generate({ client: MANUAL_CLIENT, name: parsed.data.name });
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{t("setup.agents.other")}</h2>
      <p className="text-[13px] text-pretty text-muted-foreground">{t("setup.desktop.manual.explain")}</p>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">{t("setup.desktop.manual.serverUrl")}</span>
        <CommandBlock value={url} label={t("setup.desktop.manual.copyUrl")} />
      </div>
      <AnimatePresence initial={false} mode="wait">
        {key ? (
          <m.div
            key="created"
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -4, filter: "blur(4px)" }}
            transition={spring}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("setup.desktop.manual.header")}</span>
              <CommandBlock
                value={`Authorization: Bearer ${key}`}
                secret={key}
                label={t("setup.desktop.manual.copyHeader")}
              />
              <span className="text-xs text-pretty text-muted-foreground">
                {t("setup.desktop.manual.onceNote")}{" "}
                <Link to="/api-keys" className="font-medium text-foreground underline-offset-4 hover:underline">
                  {t("setup.desktop.manual.keysLink")}
                </Link>
                .
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("setup.desktop.manual.json")}</span>
              <CommandBlock value={mcpConfig(url, key)} secret={key} label={t("setup.desktop.manual.copyJson")} />
            </div>
          </m.div>
        ) : (
          <m.form
            key="form"
            onSubmit={submit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={spring}
            className="flex flex-wrap items-end gap-2"
          >
            <Field label={t("setup.desktop.manual.name")} className="min-w-0 basis-48 flex-1">
              <Input className="text-base md:text-sm" value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Button
              type="submit"
              className="cursor-pointer"
              loading={manualKeys.pendingOf(MANUAL_CLIENT)}
              disabled={!parsed.success}
              aria-label={t("setup.desktop.manual.generateLabel")}
            >
              <HugeiconsIcon icon={RailKeyIcon} strokeWidth={1.7} />
              {t("setup.desktop.manual.generate")}
            </Button>
          </m.form>
        )}
      </AnimatePresence>
      <a
        href={GUIDES_URL}
        target="_blank"
        rel="noreferrer"
        className="group inline-flex items-center gap-1 self-start text-[13px] font-medium underline-offset-4 hover:underline"
      >
        {t("setup.desktop.manual.guides")}
        <HugeiconsIcon
          icon={ArrowUpRight01Icon}
          size={13}
          strokeWidth={2}
          className="text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      </a>
    </div>
  );
}
