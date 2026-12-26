import type { QueryClient } from "@tanstack/react-query";
import type { RegisteredRouter } from "@tanstack/react-router";
import { translate } from "@/lib/i18n/translate";
import { toast } from "@/lib/toast";
import { clearDraftLoss } from "@/modules/drafts/stores/draft-loss.store";
import { organizationTitle } from "./organization-reference";
import { reloadOrganization } from "./reload-organization";
import { watchActiveOrganization } from "./watch-active-organization";

export const followActiveOrganization = (queryClient: QueryClient, router: RegisteredRouter) =>
  watchActiveOrganization(queryClient, async ({ organization }) => {
    clearDraftLoss();
    await reloadOrganization(
      queryClient,
      router,
      router.state.matches.some(({ routeId }) => routeId === "/_app"),
    );
    toast(translate("organizations.switcher.switched", { name: organizationTitle(organization) }));
  });
