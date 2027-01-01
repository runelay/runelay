import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  APPROVAL_LIST_KEY,
  approvalQuery,
  type ApprovalVerdict,
  decideApproval,
} from "@/modules/approvals/api/approvals.api";
import { meQuery } from "@/modules/auth/api/session.api";

export const useDecideApproval = (id: string, serviceQuestion: boolean, onDecided?: () => void) => {
  const queryClient = useQueryClient();
  const { queryKey } = approvalQuery(id);
  const mutationKey = ["approvals", "decide", id];

  const { mutate, isPending, variables } = useMutation({
    mutationKey,
    mutationFn: (verdict: ApprovalVerdict) => decideApproval(id, verdict, serviceQuestion),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: async (decided, verdict) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, decided);
      void queryClient.invalidateQueries({ queryKey: APPROVAL_LIST_KEY });
      toast(translate(`approvals.decision.done.${verdict}`));
      onDecided?.();
    },
    onError: (error) => {
      toast(translateError(error), "error");
      if (error instanceof ApiError && error.status === 429) return;
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: APPROVAL_LIST_KEY });
      if (error instanceof ApiError && error.status === 403)
        void queryClient.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });

  const decide = (verdict: ApprovalVerdict) => {
    if (queryClient.isMutating({ mutationKey }) === 0) mutate(verdict);
  };

  return { decide, running: isPending ? variables : null };
};
