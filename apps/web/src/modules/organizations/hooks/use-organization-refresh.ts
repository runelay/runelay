import { useIsMutating, useQuery } from "@tanstack/react-query";
import { meQuery } from "@/modules/auth/api/session.api";
import {
  ORGANIZATION_MUTATION_KEY,
  ORGANIZATION_REFRESH_MS,
} from "@/modules/organizations/constants/organizations.constants";

export const useOrganizationRefresh = () => {
  const changing = useIsMutating({ mutationKey: ORGANIZATION_MUTATION_KEY }) > 0;
  const { refetch } = useQuery({ ...meQuery, refetchInterval: changing ? false : ORGANIZATION_REFRESH_MS });

  return () => {
    if (!changing) void refetch({ cancelRefetch: false });
  };
};
