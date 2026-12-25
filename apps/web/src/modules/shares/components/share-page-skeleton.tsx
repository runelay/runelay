import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { ShareStage } from "./share-stage";

export function SharePageSkeleton() {
  return (
    <ShareStage color="gray">
      <SkeletonScreen className="flex w-full max-w-105 flex-col items-center">
        <Skeleton className="size-19 rounded-[21px]" />
        <TextBone className="mt-5.5 w-44 text-2xl leading-[1.2]" />
        <TextBone className="mt-1.5 w-56 text-sm" />
        <Skeleton className="mt-4 h-6.5 w-44 rounded-full" />
        <div className="mt-6.5 flex min-h-15 w-full items-center justify-between rounded-[20px] py-2.5 pr-3 pl-4.5 panel-lit">
          <div className="flex flex-col gap-px">
            <TextBone className="w-12 text-[12.5px]" />
            <TextBone className="w-32 text-sm" />
          </div>
          <span className="flex">
            <IconBone className="size-11 sm:size-8.5" />
            <IconBone className="size-11 sm:size-8.5" />
          </span>
        </div>
      </SkeletonScreen>
    </ShareStage>
  );
}
