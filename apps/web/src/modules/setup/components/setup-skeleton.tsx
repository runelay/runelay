import { ButtonBone } from "@/components/ui/display/button-bone";
import { CommandBlock } from "@/components/ui/display/command-block";
import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SETUP_COMMAND } from "@/modules/api-keys/constants/client-snippets.constants";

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
              <div className={cn("flex min-w-0 flex-col", index < STEPS.length - 1 ? "pb-9" : "pb-2")}>
                <span className="flex min-h-7 items-center text-sm font-semibold text-muted-foreground">
                  {t(title)}
                </span>
                {index === 0 && (
                  <div className="flex flex-col gap-4 pt-1.5">
                    <div className="max-w-prose text-[13px]">
                      <TextBone wrap>{t("setup.steps.agents.description")}</TextBone>
                    </div>
                    <div className="flex flex-col gap-5">
                      <div className="flex flex-col gap-1.5">
                        <TextBone wrap className="text-[13px] font-medium">
                          {t("setup.agents.commandLabel")}
                        </TextBone>
                        <CommandBlock
                          value={SETUP_COMMAND(window.location.origin)}
                          label={t("setup.agents.copyCommand")}
                        />
                        <TextBone wrap className="text-xs">
                          {t("setup.agents.commandCaption")}
                        </TextBone>
                      </div>
                      <div className="flex min-h-12 items-center gap-3 rounded-lg bg-muted/60 px-3 py-2">
                        <Skeleton className="size-7 shrink-0 rounded-md" />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <TextBone wrap className="text-[13px] font-medium">
                            {t("setup.agents.waiting")}
                          </TextBone>
                          <TextBone wrap className="text-[12px]">
                            {t("setup.agents.waitingHint")}
                          </TextBone>
                        </div>
                        <Skeleton className="size-6 shrink-0 rounded-full" />
                      </div>
                      <ButtonBone label={t("setup.agents.advanced")} ghost className="px-3" />
                    </div>
                    <ButtonBone label={t("setup.skip")} ghost className="px-3" />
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
