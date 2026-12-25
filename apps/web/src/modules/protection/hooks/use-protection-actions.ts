import type { AccountSessionView, ProtectionView, TotpSetupView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { enrollDevice } from "@/modules/protection/api/device.api";
import {
  accountSessionsQuery,
  disableProtection,
  lockAccount,
  protectionQuery,
  removeTotp as removeAuthenticator,
  removeDevice,
  renewRecoveryCodes,
  signOutOtherSessions,
  signOutSession,
  startTotp,
} from "@/modules/protection/api/protection.api";
import { isDeviceWaiting } from "@/modules/protection/stores/device-wait.store";
import { hideValues } from "@/modules/protection/stores/reveal.store";
import { forgetUnlock } from "@/modules/protection/stores/unlock.store";

const showError = (error: Error) => toast(translateError(error), "error");

interface OneTimeSecrets {
  onTotp?: (setup: TotpSetupView) => void;
  onCodes?: (codes: string[]) => void;
}

export const useProtectionActions = ({ onTotp, onCodes }: OneTimeSecrets = {}) => {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["protection"] });
  const save = (protection: ProtectionView) => queryClient.setQueryData(protectionQuery.queryKey, protection);

  const changeSessions = async (keep: (session: AccountSessionView) => boolean) => {
    await queryClient.cancelQueries({ queryKey: accountSessionsQuery.queryKey });
    const previous = queryClient.getQueryData(accountSessionsQuery.queryKey);
    queryClient.setQueryData(accountSessionsQuery.queryKey, (view) => view && { items: view.items.filter(keep) });
    return { previous };
  };

  const restoreSessions = (
    error: Error,
    _input: unknown,
    snapshot?: { previous?: { items: AccountSessionView[] } },
  ) => {
    if (snapshot?.previous) queryClient.setQueryData(accountSessionsQuery.queryKey, snapshot.previous);
    showError(error);
  };

  const enroll = useMutation({
    mutationFn: async () => (await enrollDevice())?.protection ?? { cancelled: !isDeviceWaiting() },
    onSuccess: (protection) => {
      if ("cancelled" in protection) return;
      save(protection);
      toast(translate("protection.devices.added"));
    },
    onError: showError,
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => removeDevice(id),
    onSuccess: (protection, { name }) => {
      save(protection);
      toast(translate("protection.devices.removed", { name }));
    },
    onError: showError,
    onSettled: refresh,
  });

  const totp = useMutation({ mutationFn: async () => onTotp?.(await startTotp()), gcTime: 0, onError: showError });

  const removeTotp = useMutation({
    mutationFn: removeAuthenticator,
    onSuccess: (protection) => {
      save(protection);
      toast(translate("protection.methods.removed"));
    },
    onError: showError,
    onSettled: refresh,
  });

  const disable = useMutation({
    mutationFn: disableProtection,
    onSuccess: (protection) => {
      forgetUnlock();
      save(protection);
      toast(translate("protection.disable.done"));
    },
    onError: showError,
    onSettled: refresh,
  });

  const renew = useMutation({
    mutationFn: async () => onCodes?.((await renewRecoveryCodes()).recoveryCodes),
    gcTime: 0,
    onError: showError,
    onSettled: refresh,
  });

  const lock = useMutation({
    mutationFn: () => lockAccount().finally(forgetUnlock),
    onMutate: hideValues,
    onError: showError,
  });

  const signOut = useMutation({
    mutationFn: signOutSession,
    onMutate: (id) => changeSessions((session) => session.id !== id),
    onSuccess: () => toast(translate("protection.sessions.signedOut")),
    onError: restoreSessions,
    onSettled: refresh,
  });

  const signOutOthers = useMutation({
    mutationFn: signOutOtherSessions,
    onMutate: () => changeSessions(({ current }) => current),
    onSuccess: () => toast(translate("protection.sessions.othersDone")),
    onError: restoreSessions,
    onSettled: refresh,
  });

  return { enroll, remove, totp, removeTotp, renew, disable, lock, signOut, signOutOthers };
};
