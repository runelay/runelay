import { IconBone } from "@/components/ui/display/icon-bone";
import { TextBone } from "@/components/ui/display/text-bone";

const LINES = ["w-2/5", "w-11/12", "w-4/5", "w-10/12", "w-1/3", "w-3/4", "w-2/3"];
const FILES = ["w-40", "w-52", "w-32"];

export function SharedTextSkeleton({ files }: { files: boolean }) {
  return (
    <div className="mt-6.5 flex w-full flex-col gap-3">
      <div className="w-full rounded-xl panel-lit">
        <div className="flex min-h-12 items-center justify-between pr-2 pl-4.5 text-[13px]">
          <TextBone className="w-16" />
          <IconBone className="size-11 sm:size-8" />
        </div>
        <div className="flex flex-col gap-1.5 px-4.5 pt-4 pb-4.5 text-sm leading-6 hairline-t">
          {LINES.map((width) => (
            <TextBone key={width} className={width} />
          ))}
        </div>
      </div>
      {files && (
        <div className="w-full rounded-xl panel-lit">
          <div className="flex min-h-12 items-center px-4.5 text-[13px]">
            <TextBone className="w-16" />
          </div>
          {FILES.map((width) => (
            <div key={width} className="flex min-h-12 items-center px-4.5 text-[12.5px] hairline-t">
              <TextBone className={width} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
