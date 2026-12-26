import { BackBone } from "@/components/ui/display/back-bone";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";

const META = [
  { label: "approvals.detail.policy", width: "w-32" },
  { label: "approvals.detail.requestedBy", width: "w-40" },
  { label: "approvals.detail.apiKey", width: "w-28" },
  { label: "approvals.detail.requestedAt", width: "w-36" },
  { label: "approvals.detail.expiresAt", width: "w-36" },
] as const;

export function ApprovalDetailSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="mx-auto flex w-full max-w-[44rem] flex-col gap-5">
      <div className="flex items-center gap-4 max-sm:min-h-11">
        <BackBone label={t("approvals.tabs.pending")} />
        <TextBone className="text-[13px]">{t("approvals.tabs.history")}</TextBone>
      </div>
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <TextBone className="w-56 text-lg" />
          <TextBone className="w-32 text-[13px]" />
        </div>
        <Skeleton className="h-5.5 w-16 shrink-0 rounded-full" />
      </header>
      <div className="flex flex-col items-center gap-0.5 rounded-xl bg-muted/60 px-4 py-3 dark:bg-card">
        <TextBone className="w-16 text-[12px] leading-4" />
        <TextBone className="w-48 text-[15px] leading-snug" />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">{t("approvals.detail.arguments")}</span>
        <div className="flex flex-col rounded-xl bg-muted/60 p-4 text-[12px] leading-relaxed dark:bg-card">
          <TextBone className="w-6" />
          <TextBone className="ml-4 w-52" />
          <TextBone className="ml-4 w-64" />
          <TextBone className="ml-4 w-40" />
          <TextBone className="w-6" />
        </div>
      </div>
      <dl className="flex flex-col divide-y divide-border/60 rounded-xl bg-muted/60 px-4 py-1 dark:bg-card">
        {META.map(({ label, width }) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2 text-[13px]">
            <dt className="text-muted-foreground">{t(label)}</dt>
            <dd>
              <TextBone className={width} />
            </dd>
          </div>
        ))}
      </dl>
    </SkeletonScreen>
  );
}
