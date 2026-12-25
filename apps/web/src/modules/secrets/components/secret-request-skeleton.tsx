import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SecretDetailBody } from "./secret-detail-body";

export function SecretRequestSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex min-h-full flex-col">
      <SecretDetailBody
        tile={<Skeleton className="size-13 shrink-0 rounded-xl" />}
        title={<TextBone className="w-44" />}
        subtitle={<TextBone className="w-36" />}
      >
        <div className="flex flex-1 items-center justify-center py-6 lg:pb-16">
          <div className="flex w-full max-w-100 shrink-0 flex-col items-center gap-5 pb-6">
            <TextBone className="w-72 text-[17px]" />
            <div className="flex items-center">
              <Skeleton className="size-16 rounded-xl" />
              <span className="h-px w-7 bg-foreground/20" />
              <Skeleton className="size-5 rounded-full" />
              <span className="h-px w-7 bg-foreground/20" />
              <Skeleton className="size-16 rounded-xl" />
            </div>
            <TextBone className="w-52 text-[15px]" />
            <div className="flex w-full justify-between gap-4">
              <Skeleton className="flex h-11 items-center rounded-lg px-5 text-[13px] font-medium sm:h-9">
                <span className="invisible">{t("secrets.request.deny")}</span>
              </Skeleton>
              <Skeleton className="flex h-11 items-center rounded-lg px-5 text-[13px] font-medium sm:h-9">
                <span className="invisible">{t("secrets.request.authorize")}</span>
              </Skeleton>
            </div>
          </div>
        </div>
      </SecretDetailBody>
    </SkeletonScreen>
  );
}
