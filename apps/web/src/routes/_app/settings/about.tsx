import { createFileRoute } from "@tanstack/react-router";
import { PageFrame } from "@/components/ui/display/page-frame";
import { useT } from "@/lib/i18n";
import { AboutSection } from "@/modules/settings/components/about-section";

export const Route = createFileRoute("/_app/settings/about")({
  component: AboutSettingsPage,
});

function AboutSettingsPage() {
  const t = useT();
  return (
    <PageFrame title={t("settings.pages.about.title")} description={t("settings.pages.about.description")}>
      <AboutSection />
    </PageFrame>
  );
}
