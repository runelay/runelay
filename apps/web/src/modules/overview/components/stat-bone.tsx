import { TextBone } from "@/components/ui/display/text-bone";

export function StatBone() {
  return (
    <div className="flex flex-col gap-1">
      <TextBone className="w-20 text-3xl leading-[1.3]" />
      <TextBone className="w-36 text-[12px]" />
    </div>
  );
}
