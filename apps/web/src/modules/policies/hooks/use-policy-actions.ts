import type { PolicyView, UpdatePolicyInput } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { deletePolicy, policiesQuery, updatePolicy } from "@/modules/policies/api/policies.api";

const byPosition = (a: PolicyView, b: PolicyView) => a.position - b.position;

export const usePolicyActions = () => {
  const queryClient = useQueryClient();
  const key = policiesQuery.queryKey;

  const snapshot = () => ({ previous: queryClient.getQueryData(key) });

  const restore = (error: Error, _input: unknown, context: { previous?: PolicyView[] } | undefined) => {
    queryClient.setQueryData(key, context?.previous);
    toast(translateError(error), "error");
  };

  const patch = useMutation({
    mutationFn: (changes: { id: string; input: UpdatePolicyInput }[]) =>
      Promise.all(changes.map(({ id, input }) => updatePolicy(id, input))),
    onMutate: (changes) => {
      const previous = snapshot();
      queryClient.setQueryData(key, (current = []) =>
        current
          .map((policy) => {
            const change = changes.find(({ id }) => id === policy.id);
            return change ? { ...policy, ...change.input } : policy;
          })
          .sort(byPosition),
      );
      return previous;
    },
    onError: restore,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const remove = useMutation({
    mutationFn: (policy: PolicyView) => deletePolicy(policy.id),
    onMutate: (policy) => {
      const previous = snapshot();
      queryClient.setQueryData(key, (current = []) => current.filter(({ id }) => id !== policy.id));
      return previous;
    },
    onSuccess: (_data, policy) => toast(translate("policies.deleted", { name: policy.name })),
    onError: restore,
  });

  const toggle = (policy: PolicyView, enabled: boolean) => patch.mutate([{ id: policy.id, input: { enabled } }]);

  const move = (policies: PolicyView[], index: number, offset: -1 | 1) => {
    const current = policies[index];
    const neighbor = policies[index + offset];
    if (!current || !neighbor) return;
    const ordered = policies.map((policy, position) => ({ policy, position }));
    ordered[index] = { policy: current, position: index + offset };
    ordered[index + offset] = { policy: neighbor, position: index };
    patch.mutate(
      ordered
        .filter(({ policy, position }) => policy.position !== position)
        .map(({ policy, position }) => ({ id: policy.id, input: { position } })),
    );
  };

  return { toggle, move, remove: (policy: PolicyView) => remove.mutate(policy) };
};
