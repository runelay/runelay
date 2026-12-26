import type { ActiveAuthWait, AuthRefusal, AuthWaits, AuthWaitTarget } from "@/modules/auth/types/auth-wait.types";

const accountKey = (email: string) => `account:${email.trim().toLowerCase()}`;

export const addAuthWait = (waits: AuthWaits, { mode, email, code, until }: AuthRefusal): AuthWaits => ({
  ...waits,
  [code === "LOGIN_LOCKED" ? accountKey(email) : mode]: until,
});

export const activeAuthWait = (waits: AuthWaits, { mode, email }: AuthWaitTarget): ActiveAuthWait => {
  const network = waits[mode] ?? 0;
  const account = mode === "signin" ? (waits[accountKey(email)] ?? 0) : 0;
  return account > network ? { scope: "account", until: account } : { scope: "network", until: network };
};
