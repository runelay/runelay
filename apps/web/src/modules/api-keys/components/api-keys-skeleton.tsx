import { RailKeyIcon } from "@/components/layout/rail-icons";
import { ButtonBone } from "@/components/ui/display/button-bone";
import { CardRowsSkeleton } from "@/components/ui/display/card-rows-skeleton";
import { GlassTile } from "@/components/ui/display/glass-tile";
import { IconBone } from "@/components/ui/display/icon-bone";
import { PageHeader } from "@/components/ui/display/page-header";
import { SkeletonScreen } from "@/components/ui/display/skeleton-screen";
import { useT } from "@/lib/i18n";

export function ApiKeysSkeleton() {
  const t = useT();

  return (
    <SkeletonScreen className="flex flex-col gap-5">
      <PageHeader
        title={t("apiKeys.title")}
        description={t("apiKeys.description")}
        actions={<ButtonBone label={t("apiKeys.newKey")} />}
      />
      <CardRowsSkeleton
        className="px-3.5 py-3"
        leading={<GlassTile icon={RailKeyIcon} color="gray" size="md" />}
        trailing={
          <>
            <IconBone />
            <IconBone />
          </>
        }
      />
    </SkeletonScreen>
  );
}
