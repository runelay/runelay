import { ArrowRight02Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { CatalogConnectorView } from "@runelay/shared";
import { Button } from "@/components/ui/action/button";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { ConnectorIcon } from "./connector-icon";

interface ConnectorDetailsDialogProps {
  connector: CatalogConnectorView;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onConnect: () => void;
}

const ARROWS = { oauth: ArrowUpRight01Icon, api_key: ArrowRight02Icon, none: null };

export function ConnectorDetailsDialog({
  connector,
  open,
  disabled,
  onOpenChange,
  onConnect,
}: ConnectorDetailsDialogProps) {
  const t = useT();
  const { name, description, icon, artwork, auth } = connector;
  const arrow = ARROWS[auth];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={name}
      description={description}
      leading={<ConnectorIcon name={name} icon={icon} artwork={artwork} size="lg" />}
      contentClassName="sm:max-w-sm"
    >
      <div className="flex flex-col gap-2.5">
        <Button size="lg" className="h-11 w-full sm:h-9" disabled={disabled} onClick={onConnect}>
          {t("catalog.featured.connect")}
          {arrow && <HugeiconsIcon icon={arrow} strokeWidth={1.8} />}
        </Button>
        <p className="text-center text-xs text-balance text-muted-foreground">
          {t(`catalog.access.${auth}`, { name })}
        </p>
      </div>
    </Dialog>
  );
}
