import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";

interface BackBoneProps {
  label: string;
}

export function BackBone({ label }: BackBoneProps) {
  return (
    <div className="flex w-fit items-center gap-1.5 text-[13px]">
      <Skeleton className="size-4 rounded-sm" />
      <TextBone>{label}</TextBone>
    </div>
  );
}
