import { createFileRoute } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { type RawSearch, searchEnum, searchValidator } from "@/lib/search-params";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { onboardingQuery } from "@/modules/onboarding/api/onboarding.api";
import { SetupGuide } from "@/modules/setup/components/setup-guide";
import { SetupSkeleton } from "@/modules/setup/components/setup-skeleton";
import { SETUP_CLIENTS } from "@/modules/setup/constants/setup.constants";

export const Route = createFileRoute("/_app/setup")({
  validateSearch: searchValidator((search: RawSearch) => ({ agent: searchEnum(SETUP_CLIENTS, search.agent) })),
  loader: ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery(onboardingQuery);
    void queryClient.prefetchQuery(ownApiKeysQuery());
  },
  pendingComponent: SetupSkeleton,
  component: SetupPage,
});

function SetupPage() {
  const t = useT();
  const { agent } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <section className="mx-auto w-full max-w-xl pt-[clamp(1rem,10vh,7rem)]">
      <h1 className="sr-only">{t("setup.page.title")}</h1>
      <SetupGuide
        selected={agent}
        onSelect={(agent) => navigate({ search: { agent }, replace: true, resetScroll: false })}
      />
    </section>
  );
}
