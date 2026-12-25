import { useNavigate } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import { queryClient } from "@/lib/query-client";
import { forgetUnlock } from "@/modules/protection/stores/unlock.store";

export const useSignOut = () => {
  const navigate = useNavigate();

  return async () => {
    await authClient.signOut();
    forgetUnlock();
    queryClient.clear();
    navigate({ to: "/login", search: {} });
  };
};
