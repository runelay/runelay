import type { SourceView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { linkOptions } from "@tanstack/react-router";
import { AnimatePresence, m } from "motion/react";
import { Skeleton } from "@/components/ui/display/skeleton";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { useCan } from "@/modules/teams/hooks/use-can";
import { InstalledSourceGroup } from "./installed-source-group";
import { InstalledSourceLink } from "./installed-source-link";
import { PanelActionRow } from "./panel-action-row";
import { PanelSection } from "./panel-section";

const CATALOG_LINK = linkOptions({ to: "/connectors" });
const PLACEHOLDERS = [0, 1, 2];

const groupByConnector = (sources: SourceView[]) => {
  const groups = new Map<string, [SourceView, ...SourceView[]]>();
  for (const source of sources) {
    const base = source.name.replace(/_\d+$/, "");
    const items = groups.get(base);
    groups.set(base, items ? [...items, source] : [source]);
  }
  return [...groups].map(([name, items]) => ({ name, items }));
};

interface InstalledSourcesProps {
  onNavigate?: () => void;
}

export function InstalledSources({ onNavigate }: InstalledSourcesProps) {
  const t = useT();
  const { data: sources, isPending } = useQuery(sourcesQuery);
  const canConnect = useCan("connections.create");
  const empty = sources?.length === 0;

  if (empty && !canConnect) return null;

  return (
    <PanelSection label="layout.nav.installed" collapsible empty={empty}>
      {isPending && PLACEHOLDERS.map((item) => <Skeleton key={item} className="mx-2.5 my-1.5 h-5 bg-sidebar-active" />)}
      {empty && <PanelActionRow link={CATALOG_LINK} label={t("layout.shell.connectFirst")} onClick={onNavigate} />}
      <ul className="flex flex-col gap-0.5">
        <AnimatePresence initial={false}>
          {groupByConnector(sources ?? []).map((group) => (
            <m.li
              key={group.name}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ ...UI_SPRING, mass: 0.7 }}
              className="overflow-hidden"
            >
              {group.items.length > 1 ? (
                <InstalledSourceGroup name={group.name} sources={group.items} onNavigate={onNavigate} />
              ) : (
                <InstalledSourceLink source={group.items[0]} onNavigate={onNavigate} />
              )}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </PanelSection>
  );
}
