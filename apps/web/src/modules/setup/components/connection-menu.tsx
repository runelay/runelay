import { Clock01Icon, ComputerTerminal01Icon, MoreHorizontalIcon, PlugSocketIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { IconAction } from "@/components/ui/action/icon-action";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { MANUAL_CLIENT, MANUAL_SNIPPETS } from "@/modules/setup/constants/setup.constants";
import { ClientLogo } from "./client-logo";
import type { SetupGuideProps } from "./setup-guide";

interface ConnectionMenuProps extends SetupGuideProps {
  onLeave: () => void;
  returning: boolean;
}

export function ConnectionMenu({ selected, onSelect, onLeave, returning }: ConnectionMenuProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      align="end"
      className="w-64 max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto"
      trigger={<IconAction icon={MoreHorizontalIcon} className="size-10 @lg:size-8" label={t("setup.guide.options")} />}
    >
      <DropdownMenuItem checked={selected === undefined} onSelect={() => onSelect()}>
        <span className="flex items-center gap-2.5">
          <LogoMark className="size-4" />
          {t("setup.guide.app")}
        </span>
      </DropdownMenuItem>
      <DropdownMenuItem
        checked={selected === "terminal"}
        icon={ComputerTerminal01Icon}
        onSelect={() => onSelect("terminal")}
      >
        {t("setup.guide.cli")}
      </DropdownMenuItem>
      <DropdownMenuItem icon={Clock01Icon} onSelect={onLeave}>
        {t(returning ? "setup.guide.optional" : "setup.guide.later")}
      </DropdownMenuItem>
      <p className="px-2.5 pt-3 pb-1 text-xs text-muted-foreground">{t("setup.guide.manual")}</p>
      {MANUAL_SNIPPETS.map(({ client, logo }) => (
        <DropdownMenuItem key={client} checked={selected === client} onSelect={() => onSelect(client)}>
          <span className="flex items-center gap-2.5">
            <ClientLogo logo={logo} />
            {client}
          </span>
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem
        checked={selected === MANUAL_CLIENT}
        icon={PlugSocketIcon}
        onSelect={() => onSelect(MANUAL_CLIENT)}
      >
        {t("setup.agents.other")}
      </DropdownMenuItem>
    </DropdownMenu>
  );
}
