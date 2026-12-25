import { createFileRoute, redirect } from "@tanstack/react-router";
import { meQuery } from "@/modules/auth/api/session.api";
import { CliAuthorizeError } from "@/modules/cli/components/cli-authorize-error";
import { CliAuthorizeFlow } from "@/modules/cli/components/cli-authorize-flow";
import { CliAuthorizeSkeleton } from "@/modules/cli/components/cli-authorize-skeleton";
import { ProtectionDialogs } from "@/modules/protection/components/protection-dialogs";

export const Route = createFileRoute("/cli/authorize")({
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null);
    if (!me) throw redirect({ to: "/login", search: { redirect: location.href } });
  },
  pendingComponent: CliAuthorizeSkeleton,
  errorComponent: CliAuthorizeError,
  component: CliAuthorizePage,
});

function CliAuthorizePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col">
        <CliAuthorizeFlow />
      </div>
      <ProtectionDialogs />
    </main>
  );
}
