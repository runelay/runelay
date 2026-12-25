import { createFileRoute } from "@tanstack/react-router";
import { PageFrame } from "@/components/ui/display/page-frame";
import { useT } from "@/lib/i18n";
import { agentSettingsQuery } from "@/modules/settings/api/agent-settings.api";
import { PreferencesSection } from "@/modules/settings/components/preferences-section";
import { PreferencesSkeleton } from "@/modules/settings/components/preferences-skeleton";

export const Route = createFileRoute("/_app/settings/preferences")({
  loader: ({ context }) => context.queryClient.prefetchQuery(agentSettingsQuery),
  pendingComponent: PreferencesSkeleton,
  component: PreferencesSettingsPage,
});

function PreferencesSettingsPage() {
  const t = useT();
  return (
    <PageFrame title={t("settings.pages.preferences.title")} description={t("settings.pages.preferences.description")}>
      <PreferencesSection />
    </PageFrame>
  );
}
