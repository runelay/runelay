import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";

const STEPS = ["setup.steps.agents.title", "setup.steps.accounts.title"] as const;

export function SetupSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader title={t("setup.page.title")} description={t("setup.page.description")} />
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 text-xs">
          <Skeleton className="h-1 flex-1 rounded-full" />
          <TextBone className="w-14" />
        </div>
        <ol className="flex flex-col">
          {STEPS.map((title, index) => (
            <li key={title} className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4">
              <div className="relative flex justify-center">
                <Skeleton className="z-10 size-7 rounded-full" />
                {index < STEPS.length - 1 && (
                  <span aria-hidden className="absolute top-7 -bottom-1 left-1/2 w-px -translate-x-1/2 bg-border" />
                )}
              </div>
              <div className="flex min-w-0 flex-col pb-9">
                <span className="flex min-h-7 items-center text-sm font-semibold text-muted-foreground">
                  {t(title)}
                </span>
                {index === 0 && (
                  <div className="flex flex-col gap-4 pt-1.5">
                    <TextBone className="w-full max-w-prose text-[13px]" />
                    <div className="flex flex-col gap-1.5">
                      <TextBone className="w-40 text-[13px]" />
                      <Skeleton className="h-10 rounded-lg bg-muted/60" />
                      <TextBone className="w-72 text-xs" />
                    </div>
                    <Skeleton className="h-8 w-40 bg-muted/60" />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </SkeletonScreen>
  );
}
