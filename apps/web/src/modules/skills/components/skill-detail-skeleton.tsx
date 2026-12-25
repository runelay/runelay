import { BackBone } from "@/components/ui/display/back-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";

const LINES = [
  "w-1/3",
  "w-11/12",
  "w-4/5",
  "w-5/6",
  "w-2/5",
  "w-3/4",
  "w-10/12",
  "w-1/2",
  "w-7/12",
  "w-2/3",
  "w-1/4",
  "w-9/12",
];

export function SkillDetailSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-4">
      <BackBone label={t("skills.detail.back")} />
      <header className="flex items-start gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <TextBone className="w-44 text-lg" />
          <TextBone className="w-full max-w-lg text-[13px]" />
          <TextBone className="w-56 text-[12px]" />
        </div>
        <Skeleton className="mt-1 h-6 w-10 rounded-full" />
      </header>
      <div className="flex min-h-11 items-center gap-3 rounded-lg bg-muted/50 px-3 py-1.5 sm:min-h-10">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
          <TextBone className="w-52 text-[12px]" />
        </span>
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      <section className="flex flex-col gap-2 rounded-xl bg-card p-4 sm:p-5">
        <header className="flex min-h-8 items-center gap-2">
          <h2 className="flex-1 text-[13px] font-semibold">SKILL.md</h2>
          <IconBone />
        </header>
        <div className="flex flex-col rounded-lg bg-muted/50 p-4 text-[12px] leading-relaxed">
          {LINES.map((width) => (
            <TextBone key={width} className={width} />
          ))}
        </div>
      </section>
    </SkeletonScreen>
  );
}
