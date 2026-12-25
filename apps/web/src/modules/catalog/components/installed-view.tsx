import { useQuery } from "@tanstack/react-query";
import { ReconnectBanner } from "@/modules/reconnect/components/reconnect-banner";
import { sourcesQuery } from "@/modules/sources/api/sources.api";
import { SourceList } from "@/modules/sources/components/source-list";
import { SourceListSkeleton } from "@/modules/sources/components/source-list-skeleton";

export function InstalledView() {
  const { data: sources } = useQuery(sourcesQuery);
  if (!sources) return <SourceListSkeleton />;
  return (
    <div className="flex flex-col gap-3">
      <ReconnectBanner />
      <SourceList sources={sources} />
    </div>
  );
}
