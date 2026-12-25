import { useSyncExternalStore } from "react";
import { useCountdown } from "@/lib/use-countdown";

const COOLDOWN_MS = 15_000;

interface DeviceWait {
  until: number;
  total: number;
}

let wait: DeviceWait = { until: 0, total: 0 };
const listeners = new Set<() => void>();

export const waitOf = ({ code, retryAfterMs }: { code: string; retryAfterMs?: number | null }) =>
  retryAfterMs ?? (code === "cooldown" ? COOLDOWN_MS : 0);

export const startDeviceWait = (total: number) => {
  wait = { until: Date.now() + total, total };
  for (const listener of listeners) listener();
};

export const isDeviceWaiting = () => wait.until > Date.now();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useDeviceWait = () => {
  const { until, total } = useSyncExternalStore(subscribe, () => wait);
  return { seconds: useCountdown(until), until, total };
};
