import { PageHeader } from "@/components/ui/display/page-header";
import { Skeleton } from "@/components/ui/display/skeleton";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { TextBone } from "@/components/ui/display/text-bone";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ROLES = [
  { name: "w-20", detail: "w-40" },
  { name: "w-28", detail: "w-32" },
  { name: "w-16", detail: "w-44" },
  { name: "w-24", detail: "w-36" },
];

const GROUPS = [
  { name: "w-20", permissions: ["w-32", "w-40", "w-28", "w-36"] },
  { name: "w-28", permissions: ["w-36", "w-28", "w-40", "w-32", "w-44", "w-24"] },
  { name: "w-24", permissions: ["w-40", "w-32", "w-36", "w-28", "w-44", "w-24"] },
  { name: "w-16", permissions: ["w-36"] },
];

export function RolesSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t("teams.rolesPage.title")}
        description={<TextBone wrap>{t("teams.rolesPage.description", { name: "runelay" })}</TextBone>}
      />
      <div className="grid gap-4 lg:grid-cols-[288px_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-px">
          {ROLES.map(({ name, detail }, index) => (
            <div
              key={name}
              className={cn(
                "flex h-13 items-center gap-2.5 rounded-lg px-2 sm:h-11",
                index === 0 && "bg-foreground/[0.07]",
              )}
            >
              <Skeleton className="size-7.5 shrink-0 rounded-md" />
              <div className="flex min-w-0 flex-1 flex-col">
                <TextBone className={cn("text-[13px] leading-[17px]", name)} />
                <TextBone className={cn("text-[11.5px] leading-[15px]", detail)} />
              </div>
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col lg:hairline-l lg:pl-5">
          <header className="flex items-start gap-3.5 pb-4">
            <Skeleton className="size-13 shrink-0 rounded-xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
              <span className="flex h-8 items-center text-base">
                <TextBone className="w-32" />
              </span>
              <TextBone className="w-56 text-xs" />
            </div>
          </header>
          <div className="flex flex-col gap-2 pb-4">
            {GROUPS.map(({ name, permissions }) => (
              <section key={name} className="@container rounded-xl bg-muted/60 dark:bg-card">
                <div className="flex min-h-12 items-center gap-3 px-3.5 text-[13px]">
                  <Skeleton className="size-4 rounded-sm" />
                  <TextBone className={name} />
                </div>
                <div className="grid gap-0.5 px-1.5 pb-1.5 @xl:grid-cols-2">
                  {permissions.map((width) => (
                    <div key={width} className="flex min-h-11 items-center gap-2.5 px-2 text-[13px] sm:min-h-10">
                      <Skeleton className="size-4 rounded-sm" />
                      <TextBone className={width} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </SkeletonScreen>
  );
}
