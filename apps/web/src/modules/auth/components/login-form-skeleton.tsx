import { FieldBone } from "@/components/ui/display/field-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface LoginFormSkeletonProps {
  tile?: "mobile" | "always";
}

export function LoginFormSkeleton({ tile }: LoginFormSkeletonProps) {
  const t = useT();

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col items-center gap-4">
        {tile && <Skeleton className={cn("size-14 rounded-xl", tile === "mobile" && "md:hidden")} />}
        <div className="flex flex-col items-center gap-1">
          <TextBone className="w-48 text-xl" />
          <TextBone className="w-64 text-[13px]" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <FieldBone label={t("auth.fields.email")} className="h-11 sm:h-9" />
        <FieldBone label={t("auth.fields.password")} className="h-11 sm:h-9" />
      </div>
      <Skeleton className="h-9 rounded-lg" />
      <TextBone className="w-52 self-center text-[13px]" />
    </div>
  );
}
