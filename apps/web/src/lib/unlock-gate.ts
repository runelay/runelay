import { type AppError, UNLOCK_HEADER } from "@runelay/shared";

export interface UnlockGate {
  token: (method: string, path: string) => string | null;
  open: (reason: "unlock" | "setup", path: string) => Promise<boolean>;
}

let gate: UnlockGate | null = null;

export const registerUnlockGate = (next: UnlockGate) => {
  gate = next;
};

export const unlockHeaders = (method: string, path: string): Record<string, string> => {
  const token = gate?.token(method, path);
  return token ? { [UNLOCK_HEADER]: token } : {};
};

export const openUnlockGate = async (code: AppError["code"], path: string) => {
  if (code === "UNLOCK_REQUIRED") return (await gate?.open("unlock", path)) ?? false;
  if (code === "PROTECTION_REQUIRED") return (await gate?.open("setup", path)) ?? false;
  return false;
};
