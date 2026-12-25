import { useSearch } from "@tanstack/react-router";
import { SearchBone } from "@/components/ui/display/search-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { SecretDetailSkeleton } from "./secret-detail-skeleton";
import { SecretFrame } from "./secret-frame";
import { SecretRowsSkeleton } from "./secret-rows-skeleton";

export function SecretsSkeleton() {
  const t = useT();
  const opened = Boolean(useSearch({ strict: false }).item);

  return (
    <SkeletonScreen>
      <SecretFrame
        listLabel={t("secrets.list.label")}
        detailLabel={t("secrets.detail.label")}
        opened={opened}
        list={
          <>
            <div className="flex items-center gap-1.5 px-3 pt-3 pb-1.5 lg:px-2.5 lg:pt-2.5">
              <SearchBone className="min-w-0 flex-1 sm:h-8" />
              <Skeleton className="size-11 rounded-lg sm:size-8" />
            </div>
            <div className="px-2">
              <SecretRowsSkeleton />
            </div>
          </>
        }
        detail={<SecretDetailSkeleton />}
      />
    </SkeletonScreen>
  );
}
