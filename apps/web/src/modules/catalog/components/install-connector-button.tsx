import { Add01Icon, Key01Icon, Login03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";

interface InstallConnectorButtonProps {
  name: string;
  pending: boolean;
  prominent: boolean;
  onInstall: () => void;
  onUseToken?: () => void;
}

export function InstallConnectorButton({
  name,
  pending,
  prominent,
  onInstall,
  onUseToken,
}: InstallConnectorButtonProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = t("catalog.install", { name });

  if (onUseToken)
    return (
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        className="w-52"
        trigger={
          <Button
            variant={prominent ? "default" : "glass"}
            size={prominent ? "sm" : "icon-sm"}
            aria-label={label}
            disabled={pending}
          >
            {prominent ? t("catalog.featured.connect") : <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={1.6} />}
          </Button>
        }
      >
        <DropdownMenuItem icon={Login03Icon} onSelect={onInstall}>
          {t("catalog.signIn")}
        </DropdownMenuItem>
        <DropdownMenuItem icon={Key01Icon} onSelect={onUseToken}>
          {t("catalog.useToken")}
        </DropdownMenuItem>
      </DropdownMenu>
    );

  return prominent ? (
    <Button size="sm" disabled={pending} onClick={onInstall}>
      {t("catalog.featured.connect")}
    </Button>
  ) : (
    <IconAction icon={Add01Icon} label={label} variant="glass" onClick={onInstall} disabled={pending} />
  );
}
