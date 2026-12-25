import { createFileRoute } from "@tanstack/react-router";
import { PageFrame } from "@/components/ui/display/page-frame";
import { useT } from "@/lib/i18n";
import { OrganizationSettingsSection } from "@/modules/organizations/components/organization-settings-section";
import { OrganizationSkeleton } from "@/modules/organizations/components/organization-skeleton";

export const Route = createFileRoute("/_app/settings/organization")({
  pendingComponent: OrganizationSkeleton,
  component: OrganizationSettingsPage,
});

function OrganizationSettingsPage() {
  const t = useT();
  return (
    <PageFrame
      title={t("settings.pages.organization.title")}
      description={t("settings.pages.organization.description")}
    >
      <OrganizationSettingsSection />
    </PageFrame>
  );
}
