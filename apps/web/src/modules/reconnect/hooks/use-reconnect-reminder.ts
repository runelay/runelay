import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { readStorage, writeStorage } from "@/lib/storage";
import { meQuery } from "@/modules/auth/api/session.api";
import { needsAuthQuery } from "@/modules/sources/api/sources.api";

const listeners = new Set<() => void>();
const fallback = new Map<string, string>();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
};

const readDismissed = (raw: string | null) => {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) return new Set<string>(parsed);
  } catch {
    return new Set<string>();
  }
  return new Set<string>();
};

export function useReconnectReminder() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: pending = [], isPending } = useQuery(needsAuthQuery);
  const key = `runelay-reconnect-dismissed:${me.organization.id}:${me.user.id}`;
  const saved = useSyncExternalStore(subscribe, () => fallback.get(key) ?? readStorage(key));
  const dismissed = readDismissed(saved);
  const dismissedNames: string[] = [];
  const reminders = pending.map(({ name, ownerId, connectedAt }) => {
    const id = JSON.stringify([name, ownerId, connectedAt]);
    if (dismissed.has(id)) dismissedNames.push(name);
    return id;
  });
  const count = pending.length - dismissedNames.length;
  const dismissAll = () => {
    if (!count) return;
    const value = JSON.stringify(reminders);
    writeStorage(key, value);
    if (readStorage(key) !== value) fallback.set(key, value);
    else fallback.delete(key);
    for (const notify of listeners) notify();
  };
  return { count, isPending, dismissAll, dismissedNames, dismissedAll: pending.length > 0 && count === 0 };
}
