import { createFileRoute } from "@tanstack/react-router";
import { PageFrame } from "@/components/ui/display/page-frame";
import { useT } from "@/lib/i18n";
import { ProfileSection } from "@/modules/settings/components/profile-section";

export const Route = createFileRoute("/_app/settings/profile")({
  component: ProfileSettingsPage,
});

function ProfileSettingsPage() {
  const t = useT();
  return (
    <PageFrame title={t("settings.pages.profile.title")} description={t("settings.pages.profile.description")}>
      <ProfileSection />
    </PageFrame>
  );
}
