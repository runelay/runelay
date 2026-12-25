import { useParams } from "@tanstack/react-router";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";
import { SecretFrame } from "./secret-frame";
import { SecretRequestSkeleton } from "./secret-request-skeleton";
import { SecretRowsSkeleton } from "./secret-rows-skeleton";

export function SecretRequestsSkeleton() {
  const t = useT();
  const opened = Boolean(useParams({ strict: false }).id);

  return (
    <SkeletonScreen>
      <SecretFrame
        listLabel={t("secrets.requests.label")}
        detailLabel={t("secrets.requests.title")}
        opened={opened}
        list={
          <div className="px-2">
            <div className="flex h-15 items-center px-2 lg:h-12 lg:pt-1">
              <h1 className="text-[13px] font-semibold">{t("secrets.requests.title")}</h1>
            </div>
            <SecretRowsSkeleton />
          </div>
        }
        detail={<SecretRequestSkeleton />}
      />
    </SkeletonScreen>
  );
}
