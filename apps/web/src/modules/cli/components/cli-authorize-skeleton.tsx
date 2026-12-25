import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";

export function CliAuthorizeSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <Skeleton className="size-14 rounded-xl" />
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-[-0.02em]">{t("cli.authorize.title")}</h1>
            <p className="text-[13px] text-muted-foreground">{t("cli.authorize.typeCode")}</p>
          </div>
        </div>
        <Skeleton className="h-12 rounded-lg bg-muted/60" />
        <Skeleton className="h-9 rounded-lg" />
      </div>
    </SkeletonScreen>
  );
}
