import { ButtonBone } from "@/components/ui/display/button-bone";
import { CardRowsSkeleton } from "@/components/ui/display/card-rows-skeleton";
import { IconBone } from "@/components/ui/display/icon-bone";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";

export function SecretsSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="text-lg font-semibold">{t("secrets.title")}</h1>
          <p className="text-[13px] text-muted-foreground">{t("secrets.description")}</p>
        </div>
        <ButtonBone label={t("secrets.newSecret")} />
      </header>
      <CardRowsSkeleton
        trailing={
          <div className="flex gap-3">
            <IconBone />
            <IconBone />
          </div>
        }
      />
    </SkeletonScreen>
  );
}
