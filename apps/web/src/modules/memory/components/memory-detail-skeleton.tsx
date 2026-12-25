import { BackBone } from "@/components/ui/display/back-bone";
import { FieldBone } from "@/components/ui/display/field-bone";
import { IconBone } from "@/components/ui/display/icon-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";

const LINKS = ["memory.links.outgoing", "memory.links.incoming"] as const;

export function MemoryDetailSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-4">
      <BackBone label={t("memory.detail.back")} />
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2 text-lg">
            <TextBone className="w-52" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <TextBone className="w-64 text-[12px]" />
        </div>
        <IconBone />
        <IconBone />
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
        <div className="flex flex-col gap-4 rounded-xl bg-card p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldBone label={t("memory.fields.name")} />
            <FieldBone label={t("memory.fields.type")} />
          </div>
          <FieldBone label={t("memory.fields.description")} />
          <Skeleton className="h-13 rounded-lg bg-muted/50" />
          <FieldBone label={t("memory.fields.body")} className="h-[45dvh]" />
          <Skeleton className="h-8 w-20 self-end rounded-lg" />
        </div>
        <section className="flex flex-col gap-4 rounded-xl bg-card p-4 sm:p-5">
          <h2 className="text-[13px] font-semibold">{t("memory.links.title")}</h2>
          {LINKS.map((label) => (
            <div key={label} className="flex flex-col gap-1.5">
              <h3 className="text-[12px] font-medium text-muted-foreground">{t(label)}</h3>
              <div className="flex flex-wrap gap-1.5">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-36" />
              </div>
            </div>
          ))}
        </section>
      </div>
    </SkeletonScreen>
  );
}
