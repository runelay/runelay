import type { ProtectionTokenView } from "@runelay/shared";
import { useSyncExternalStore } from "react";
import { registerUnlockGate } from "@/lib/unlock-gate";
import { unlockHere } from "@/modules/protection/api/device.api";

const TICK_MS = 10_000;
const CODE_MS = 30_000;
const MINUTE_MS = 60_000;
const PROTECTION_PATH = "/protection/";
const METHOD_PATHS = ["/protection/totp", "/protection/devices"];

export type UnlockScope = "full" | "methods" | "setup";

export interface UnlockPrompt {
  id: number;
  kind: "unlock" | "setup";
  recoverable: boolean;
  subject: string | null;
  freshCode: boolean;
}

interface UnlockState {
  open: boolean;
  minutesLeft: number;
  prompt: UnlockPrompt | null;
}

interface HeldUnlock {
  token: string;
  until: number;
  scope: UnlockScope | "totp-enrollment";
}

let held: HeldUnlock | null = null;
let prompt: UnlockPrompt | null = null;
let answer: Promise<boolean> | null = null;
let settle: ((unlocked: boolean) => void) | null = null;
let codeUsedAt = 0;
let promptCount = 0;
let ticker: ReturnType<typeof setInterval> | undefined;
let state: UnlockState = { open: false, minutesLeft: 0, prompt: null };
const listeners = new Set<() => void>();
const subjects = new Map<string, string>();

const publish = () => {
  if (held && held.until <= Date.now()) held = null;
  if (!held) clearInterval(ticker);
  const open = held?.scope === "full";
  const minutesLeft = held && open ? Math.ceil((held.until - Date.now()) / MINUTE_MS) : 0;
  if (state.open === open && state.minutesLeft === minutesLeft && state.prompt === prompt) return;
  state = { open, minutesLeft, prompt };
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const takeToken = (method: string, path: string) => {
  publish();
  if (!held) return null;
  const { token, scope } = held;
  if (scope === "totp-enrollment" && path !== "/protection/totp/confirm") return null;
  if (scope === "full" && method === "POST" && path === "/protection/totp") {
    held.scope = "totp-enrollment";
    publish();
  } else if (scope === "full" || scope === "totp-enrollment") {
    forgetUnlock();
  }
  return token;
};

export const holdUnlock = ({ token, expiresAt }: ProtectionTokenView, scope: UnlockScope) => {
  held = { token, until: Date.parse(expiresAt), scope };
  clearInterval(ticker);
  ticker = setInterval(publish, TICK_MS);
  publish();
};

export const forgetUnlock = () => {
  held = null;
  publish();
};

export const markCodeUsed = () => {
  codeUsedAt = Date.now();
};

export const answerPrompt = (unlocked: boolean) => {
  const done = settle;
  prompt = null;
  answer = null;
  settle = null;
  publish();
  done?.(unlocked);
};

const ask = (next: Omit<UnlockPrompt, "id">, attempt?: () => Promise<ProtectionTokenView | null>) => {
  if (answer) return answer;
  promptCount += 1;
  const asked = { ...next, id: promptCount };
  answer = new Promise((resolve) => {
    settle = resolve;
  });
  const show = () => {
    prompt = asked;
    publish();
  };
  if (!attempt) show();
  else
    void attempt().then((unlocked) => {
      if (!unlocked) return show();
      holdUnlock(unlocked, "full");
      answerPrompt(true);
    }, show);
  return answer;
};

export const askSetup = () => ask({ kind: "setup", recoverable: false, subject: null, freshCode: false });

const askUnlock = (path: string) =>
  ask(
    {
      kind: "unlock",
      recoverable: METHOD_PATHS.some((method) => path.startsWith(method)),
      subject: subjects.get(path) ?? null,
      freshCode: Date.now() - codeUsedAt < CODE_MS,
    },
    unlockHere,
  );

export const nameUnlockSubject = (path: string, subject: string) => subjects.set(path, subject);

export const unlockTokenFor = async (path: string) => {
  const token = takeToken("POST", path);
  if (token) return token;
  return (await askUnlock(path)) ? takeToken("POST", path) : null;
};

registerUnlockGate({
  token: takeToken,
  open: async (reason, path) => {
    if (answer && path.startsWith(PROTECTION_PATH)) return false;
    if (reason === "setup") return askSetup();
    forgetUnlock();
    return askUnlock(path);
  },
});

export const subscribeUnlock = subscribe;

export const isUnlocked = () => state.open;

export const currentPrompt = () => state.prompt;

export const useUnlock = () => useSyncExternalStore(subscribe, () => state);
