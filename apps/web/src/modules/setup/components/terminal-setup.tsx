import { CommandBlock } from "@/components/ui/display/command-block";
import { useT } from "@/lib/i18n";
import { SETUP_COMMAND } from "@/modules/api-keys/constants/client-snippets.constants";

export function TerminalSetup() {
  const t = useT();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t("setup.steps.agents.title")}</h2>
        <p className="text-[13px] text-pretty text-muted-foreground">{t("setup.steps.agents.description")}</p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-medium">{t("setup.agents.commandLabel")}</h3>
        <CommandBlock value={SETUP_COMMAND(window.location.origin)} label={t("setup.agents.copyCommand")} />
        <p className="text-[13px] text-pretty text-muted-foreground">{t("setup.agents.commandCaption")}</p>
      </div>
    </div>
  );
}
