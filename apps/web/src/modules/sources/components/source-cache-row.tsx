import { CACHE_TTL_SECONDS, type CacheTtlSeconds, type SourceView } from "@runelay/shared";
import { Select } from "@/components/ui/form/select";
import { useT } from "@/lib/i18n";
import { CACHE_TTL_LABEL } from "@/modules/sources/constants/source.constants";
import { useSourceActions } from "@/modules/sources/hooks/use-source-actions";
import { useCan } from "@/modules/teams/hooks/use-can";

export function SourceCacheRow({ source }: { source: SourceView }) {
  const t = useT();
  const { cache } = useSourceActions(source.name);
  const canEdit = useCan("connections.edit");
  const options = CACHE_TTL_SECONDS.map((seconds) => ({ value: String(seconds), label: t(CACHE_TTL_LABEL[seconds]) }));

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-3 py-1.5 sm:min-h-10">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium">{t("sources.cache.label")}</span>
        <span className="text-[12px] text-muted-foreground">{t("sources.cache.hint")}</span>
      </span>
      <Select
        variant="ghost"
        align="end"
        label={t("sources.cache.label")}
        value={String(source.cacheTtlSeconds)}
        options={options}
        disabled={!canEdit}
        onChange={(value) => cache.mutate(Number(value) as CacheTtlSeconds)}
      />
    </div>
  );
}
