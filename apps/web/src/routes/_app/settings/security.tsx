import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FadeIn } from "@/components/ui/display/fade-in";
import { PageFrame } from "@/components/ui/display/page-frame";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { accountSessionsQuery, protectionQuery } from "@/modules/protection/api/protection.api";
import { DeviceSection } from "@/modules/protection/components/device-section";
import { DisableSection } from "@/modules/protection/components/disable-section";
import { MethodSection } from "@/modules/protection/components/method-section";
import { PasswordSection } from "@/modules/protection/components/password-section";
import { ProtectionOff } from "@/modules/protection/components/protection-off";
import { SecuritySkeleton } from "@/modules/protection/components/security-skeleton";
import { SessionSection } from "@/modules/protection/components/session-section";

export const Route = createFileRoute("/_app/settings/security")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(accountSessionsQuery);
    return context.queryClient.ensureQueryData(protectionQuery);
  },
  pendingComponent: SecuritySkeleton,
  errorComponent: RouteError,
  component: SecuritySettingsPage,
});

function SecuritySettingsPage() {
  const t = useT();
  const { data: protection } = useSuspenseQuery(protectionQuery);

  return (
    <PageFrame title={t("protection.title")} description={t("protection.description")}>
      {protection.enabledAt ? (
        <FadeIn className="flex flex-col gap-7">
          <DeviceSection devices={protection.devices} />
          <MethodSection {...protection} />
        </FadeIn>
      ) : (
        <ProtectionOff />
      )}
      {protection.hasPassword && <PasswordSection />}
      <SessionSection />
      {protection.enabledAt && <DisableSection />}
    </PageFrame>
  );
}
