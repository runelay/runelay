import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";
import { ContextCells } from "./context-cells";

interface ContextRowsSkeletonProps {
  heading?: string;
  toggles?: boolean;
}

export function ContextRowsSkeleton({ heading, toggles }: ContextRowsSkeletonProps) {
  return (
    <SkeletonScreen className="@container -mx-3 flex min-w-0 flex-col">
      {heading && (
        <div className="px-3 py-2 text-[12px] font-medium">
          <TextBone>{heading}</TextBone>
        </div>
      )}
      {BONE_WIDTHS.map(({ title, detail }) => (
        <div key={title} className="flex min-h-15 items-center gap-3 px-3 py-2.5">
          <Skeleton className="mt-0.5 size-4 shrink-0 self-start rounded-sm" />
          <ContextCells
            name={<TextBone className={title} />}
            description={<TextBone className={detail} />}
            folder={<TextBone className="w-24" />}
            updatedAt={<TextBone className="w-14" />}
          />
          {toggles && <Skeleton className="h-6 w-10 shrink-0 rounded-full" />}
        </div>
      ))}
    </SkeletonScreen>
  );
}
