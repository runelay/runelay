import { PlugSocketIcon } from "@hugeicons/core-free-icons";
import type { RankedCountView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { RankedBarRow } from "./ranked-bar-row";
import { WidgetCard } from "./widget-card";

interface TopConnectorsWidgetProps {
  items: RankedCountView[];
}

export function TopConnectorsWidget({ items }: TopConnectorsWidgetProps) {
  const t = useT();
  const { data: sources } = useQuery(sourcesQuery);
  const iconOf = (name: string) => {
    const source = sources?.find((source) => source.name === name);
    return { icon: source?.icon ?? null, artwork: source?.artwork };
  };

  return (
    <WidgetCard icon={PlugSocketIcon} title={t("overview.topConnectors.title")}>
      {items.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{t("overview.topConnectors.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3 max-h-80 overflow-y-auto overscroll-contain -mr-2 pr-2 [scrollbar-width:thin]">
          {items.map((item) => (
            <RankedBarRow
              key={item.name}
              item={item}
              leading={<ConnectorIcon name={item.name} {...iconOf(item.name)} size="sm" />}
            />
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
