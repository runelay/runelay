import { Skeleton } from "@/components/ui/display/skeleton";
import { BONE_WIDTHS } from "@/components/ui/display/skeleton.constants";
import { TextBone } from "@/components/ui/display/text-bone";

export function MemberPickerSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col">
      {BONE_WIDTHS.slice(0, 4).map(({ title }) => (
        <div key={title} className="flex min-h-11 items-center gap-2.5 px-2.5">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <TextBone className={`text-[13px] ${title}`} />
        </div>
      ))}
    </div>
  );
}
