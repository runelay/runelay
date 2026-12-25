import { canShare } from "@runelay/shared/share-crypto";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { SecretBox } from "./secret-box";
import { SecretDetailBody } from "./secret-detail-body";

const ACTION = "size-11 sm:size-8";

export function SecretDetailSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex min-h-full flex-col">
      <SecretDetailBody
        tile={<Skeleton className="size-13 shrink-0 rounded-xl" />}
        title={<TextBone className="w-44" />}
        subtitle={<TextBone className="w-24" />}
        actions={
          <div className="flex shrink-0 items-center gap-0.5">
            {canShare() && <ButtonBone label={t("shares.action")} className="mr-1 max-sm:hidden" />}
            <Skeleton className="h-11 w-11 rounded-lg sm:h-8 sm:w-19" />
            <IconBone className={ACTION} />
          </div>
        }
      >
        <SecretBox>
          <div className="flex min-h-12 items-center gap-1 py-2 pr-1.5 pl-3.5">
            <div className="flex min-w-0 flex-1 flex-col">
              <TextBone className="w-12 text-[11.5px] leading-4" />
              <TextBone className="w-28 text-[11px] leading-[18px]" />
            </div>
            <IconBone className={ACTION} />
            <IconBone className={ACTION} />
          </div>
        </SecretBox>
        <SecretBox>
          <div className="flex min-h-12 items-center gap-2.5 py-2 pr-1.5 pl-3.5">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11.5px] leading-4 text-muted-foreground">{t("secrets.detail.readers")}</span>
              <Skeleton className="mt-1 h-5.5 w-24" />
            </div>
            <IconBone className={ACTION} />
          </div>
          <div className="flex min-h-12 items-center gap-2.5 px-3.5 py-2">
            <Skeleton className="size-7.5 shrink-0 rounded-md" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11.5px] leading-4 text-muted-foreground">{t("secrets.detail.approval")}</span>
              <TextBone className="w-28 text-[13px] leading-[18px]" />
            </div>
          </div>
        </SecretBox>
      </SecretDetailBody>
    </SkeletonScreen>
  );
}
