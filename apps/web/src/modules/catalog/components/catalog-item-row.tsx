import type { CatalogConnectorView } from "@runelay/shared";
import { useState } from "react";
import { CatalogItemActions } from "./catalog-item-actions";
import { CatalogItemTarget } from "./catalog-item-target";
import { ConnectorIcon } from "./connector-icon";
import { ConnectorStatusDot } from "./connector-status-dot";

interface CatalogItemRowProps {
  connector: CatalogConnectorView;
}

export function CatalogItemRow({ connector }: CatalogItemRowProps) {
  const [viewing, setViewing] = useState(false);

  return (
    <div className="relative flex min-h-16 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200 hover:bg-muted/50 [&_.button-glass]:backdrop-filter-none">
      <CatalogItemTarget
        connector={connector}
        label={connector.name}
        onView={() => setViewing(true)}
        className="rounded-xl"
      />
      <ConnectorIcon name={connector.name} icon={connector.icon} artwork={connector.artwork} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate text-[13px] font-semibold">{connector.name}</span>
          {connector.status && <ConnectorStatusDot status={connector.status} />}
        </span>
        <span className="line-clamp-1 text-[12px] text-muted-foreground">{connector.description}</span>
      </div>
      <div className="relative">
        <CatalogItemActions connector={connector} viewing={viewing} onViewingChange={setViewing} />
      </div>
    </div>
  );
}
