import type { RevealedSecretView } from "@runelay/shared";
import { useSyncExternalStore } from "react";
import { api } from "@/lib/api-client";
import { isUnlocked, nameUnlockSubject, subscribeUnlock } from "./unlock.store";

const SHOWN_MS = 30_000;
const CLIPBOARD_MS = 60_000;
const NOTHING: ReadonlyMap<string, string> = new Map();

export const WHOLE_VALUE = "";

let secretId: string | null = null;
let shown = NOTHING;
let clipboardTimer: ReturnType<typeof setTimeout> | undefined;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

const commit = (next: ReadonlyMap<string, string>) => {
  if (next === shown) return;
  shown = next;
  for (const listener of listeners) listener();
};

export const hideValue = (field: string) => {
  clearTimeout(timers.get(field));
  timers.delete(field);
  if (!shown.has(field)) return;
  const rest = new Map(shown);
  rest.delete(field);
  commit(rest.size ? rest : NOTHING);
};

export const hideValues = () => {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  commit(NOTHING);
};

export const readSecret = (id: string, name: string, field?: string) => {
  const path = `/secrets/${encodeURIComponent(id)}/reveal`;
  nameUnlockSubject(path, name);
  return api.post<RevealedSecretView>(path, field ? { field } : {});
};

const fetchValues = async (id: string, name: string, field?: string) => {
  const revealed = await readSecret(id, name, field);
  return "value" in revealed
    ? [[field ?? WHOLE_VALUE, revealed.value] as const]
    : revealed.fields.map((entry) => [entry.name, entry.value] as const);
};

export const revealValues = async (id: string, name: string, field?: string) => {
  const values = await fetchValues(id, name, field);
  if (secretId !== id || document.hidden) return;
  for (const [key] of values) {
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => hideValue(key), SHOWN_MS),
    );
  }
  commit(new Map([...shown, ...values]));
};

const clearClipboard = () => {
  document.removeEventListener("copy", keepClipboard);
  if (document.hasFocus()) void navigator.clipboard.writeText("").catch(() => undefined);
};

const keepClipboard = () => {
  clearTimeout(clipboardTimer);
  document.removeEventListener("copy", keepClipboard);
};

export const copyValue = async (id: string, name: string, field?: string) => {
  const key = field ?? WHOLE_VALUE;
  const value = shown.get(key) ?? fetchValues(id, name, field).then((values) => values[0]?.[1] ?? "");
  const text = Promise.resolve(value).then((plain) => new Blob([plain], { type: "text/plain" }));
  await Promise.all([text, navigator.clipboard.write([new ClipboardItem({ "text/plain": text })])]);
  keepClipboard();
  clipboardTimer = setTimeout(clearClipboard, CLIPBOARD_MS);
  document.addEventListener("copy", keepClipboard);
};

export const watchRevealedSecret = (id: string) => {
  secretId = id;
  return () => {
    if (secretId === id) secretId = null;
    hideValues();
  };
};

document.addEventListener("visibilitychange", () => {
  if (document.hidden) hideValues();
});

subscribeUnlock(() => {
  if (!isUnlocked()) hideValues();
});

export const useRevealedValues = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => shown,
  );
