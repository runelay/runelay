import { useInfiniteQuery } from "@tanstack/react-query";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { apiKeyActivityQuery, type KeyActivityFilter } from "@/modules/api-keys/api/api-keys.api";

interface KeyEventTotalProps {
  keyId: string;
  filter: KeyActivityFilter;
}

export function KeyEventTotal({ keyId, filter }: KeyEventTotalProps) {
  const t = useT();
  const { data } = useInfiniteQuery(apiKeyActivityQuery(keyId, filter));
  const total = data?.pages[0]?.total;
  if (total === undefined) return null;
  return (
    <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
      {t.plural("activity.key.events", total, { count: formatNumber(total) })}
    </span>
  );
}
