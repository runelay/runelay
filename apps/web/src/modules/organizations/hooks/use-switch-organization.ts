import type { MeView, OrganizationView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { meQuery } from "@/modules/auth/api/session.api";
import { setActiveOrganization } from "@/modules/organizations/api/organizations.api";
import { ORGANIZATION_MUTATION_KEY } from "@/modules/organizations/constants/organizations.constants";
import { organizationTitle } from "@/modules/organizations/utils/organization-reference";
import { reloadOrganization } from "@/modules/organizations/utils/reload-organization";

export const useResetOrganizationData = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return async (me: MeView) => {
    await queryClient.cancelQueries({ queryKey: meQuery.queryKey });
    queryClient.setQueryData(meQuery.queryKey, me);
    await reloadOrganization(queryClient, router, true);
  };
};

export const useSwitchOrganization = () => {
  const reset = useResetOrganizationData();

  return useMutation({
    mutationKey: ORGANIZATION_MUTATION_KEY,
    mutationFn: (organization: OrganizationView) => setActiveOrganization({ organizationId: organization.id }),
    onSuccess: async (me) => {
      await reset(me);
      toast(translate("organizations.switcher.switched", { name: organizationTitle(me.organization) }));
    },
    onError: (error) => toast(translateError(error), "error"),
  });
};
