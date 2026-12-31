import { canShare } from "@runelay/shared/share-crypto";
import { BackBone } from "@/components/ui/display/back-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SegmentedBone } from "@/components/ui/display/segmented-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { cn } from "@/lib/utils";
import { DETAIL_COLUMNS, DETAIL_HEADER } from "./detail-layout";

const LINES = ["w-1/3", "w-11/12", "w-4/5", "w-5/6", "w-2/5", "w-3/4", "w-10/12", "w-1/2", "w-7/12", "w-2/3"];
const FACTS = ["w-28", "w-20", "w-24", "w-32"];

interface DetailSkeletonProps {
  back: string;
  tabs: string[];
  toggle?: boolean;
}

export function DetailSkeleton({ back, tabs, toggle = false }: DetailSkeletonProps) {
  return (
    <SkeletonScreen className="@container flex min-w-0 flex-col gap-4">
      <BackBone label={back} />
      <header className={DETAIL_HEADER}>
        <Skeleton className="size-9 rounded-lg" />
        <TextBone className="w-44 text-lg" />
        <div className="flex items-center gap-1">
          {canShare() && <IconBone />}
          <IconBone />
          {toggle ? <Skeleton className="ml-1 h-6 w-10 rounded-full" /> : <IconBone />}
        </div>
        <p className="text-[13px]">
          <TextBone className="w-3/5" />
        </p>
      </header>
      <div className={DETAIL_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-5">
          <SegmentedBone labels={tabs} />
          <div className="flex flex-col gap-1 text-sm leading-6">
            {LINES.map((width) => (
              <TextBone key={width} className={width} />
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-col text-[13px] @max-3xl:hidden">
          {FACTS.map((width) => (
            <div key={width} className="flex min-h-8 items-center gap-2">
              <TextBone className="w-20" />
              <TextBone className={cn("ml-6", width)} />
            </div>
          ))}
        </div>
      </div>
    </SkeletonScreen>
  );
}
