import type {
  AccountSessionView,
  ChangePasswordInput,
  ProtectionMethodAddedView,
  ProtectionTokenView,
  ProtectionView,
  RecoveryCodesView,
  SetupProofInput,
  TotpSetupView,
} from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { writeStorage } from "@/lib/storage";

const PROTECTION_KEY = ["protection"] as const;

export const PROTECTED_KEY = "runelay-protected";

export const readProtection = async () => {
  const protection = await api.get<ProtectionView>("/protection");
  writeStorage(PROTECTED_KEY, protection.enabledAt ? "true" : null);
  return protection;
};

export const protectionQuery = queryOptions({
  queryKey: [...PROTECTION_KEY, "state"],
  queryFn: () => readProtection(),
});

export const accountSessionsQuery = queryOptions({
  queryKey: [...PROTECTION_KEY, "sessions"],
  queryFn: () => api.get<{ items: AccountSessionView[] }>("/protection/sessions"),
});

export const sendSetupCode = () => api.post<{ expiresAt: string }>("/protection/setup/code");

export const proveIdentity = (proof: SetupProofInput) =>
  api.post<ProtectionTokenView>("/protection/setup/verify", proof);

export const startTotp = () => api.post<TotpSetupView>("/protection/totp");

export const renewTotp = () => api.post<TotpSetupView>("/protection/totp", { renew: true });

export const confirmTotp = (code: string) => api.post<ProtectionMethodAddedView>("/protection/totp/confirm", { code });

export const removeTotp = () => api.delete<ProtectionView>("/protection/totp");

export const disableProtection = () => api.delete<ProtectionView>("/protection");

export const unlockWithCode = (code: string) =>
  api.post<ProtectionTokenView>("/protection/unlock", { method: "totp", code });

export const recoverWithCode = (code: string) => api.post<ProtectionTokenView>("/protection/recover", { code });

export const lockAccount = () => api.post<null>("/protection/lock");

export const removeDevice = (id: string) => api.delete<ProtectionView>(`/protection/devices/${encodeURIComponent(id)}`);

export const renewRecoveryCodes = () => api.post<RecoveryCodesView>("/protection/recovery-codes");

export const changePassword = (input: ChangePasswordInput) =>
  api.post<{ signedOut: number }>("/auth/change-password", input);

export const signOutSession = (id: string) => api.delete<null>(`/protection/sessions/${encodeURIComponent(id)}`);

export const signOutOtherSessions = () => api.delete<{ signedOut: number }>("/protection/sessions");
