import type { ShareKind } from "@runelay/shared";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";
import { ShareStage } from "./share-stage";
import { SharedTextSkeleton } from "./shared-text-skeleton";

export function SharePageSkeleton({ kind }: { kind?: ShareKind }) {
  return (
    <ShareStage color="gray">
      <SkeletonScreen
        className={cn(
          "flex w-full flex-col items-center",
          kind === "memory" || kind === "skill" ? "max-w-170" : "max-w-105",
        )}
      >
        <Skeleton className="size-16 rounded-xl" />
        <TextBone className="mt-5.5 w-44 text-2xl leading-[1.2]" />
        <TextBone className="mt-1.5 w-56 text-sm" />
        <Skeleton className="mt-4 h-6.5 w-44 rounded-lg" />
        {kind === "secret" && (
          <div className="mt-6.5 flex min-h-15 w-full items-center justify-between rounded-xl py-2.5 pr-3 pl-4.5 panel-lit">
            <div className="flex flex-col gap-px">
              <TextBone className="w-12 text-[12.5px]" />
              <TextBone className="w-32 text-sm" />
            </div>
            <span className="flex">
              <IconBone className="size-11 sm:size-8.5" />
              <IconBone className="size-11 sm:size-8.5" />
            </span>
          </div>
        )}
        {(kind === "memory" || kind === "skill") && <SharedTextSkeleton files={kind === "skill"} />}
      </SkeletonScreen>
    </ShareStage>
  );
}
