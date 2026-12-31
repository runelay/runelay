import { TextBone } from "@/components/ui/display/text-bone";

export function HealthRowSkeleton({ label }: { label: string }) {
  return (
    <div className="flex min-h-11 items-center gap-2 px-2 text-[13px] lg:min-h-9">
      <TextBone className="font-medium">{label}</TextBone>
      <TextBone className="mr-5.5 ml-auto w-3" />
    </div>
  );
}
