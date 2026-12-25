import { useSyncExternalStore } from "react";

const TICK_MS = 250;

export const secondsUntil = (until: number, now = Date.now()) => Math.max(0, Math.ceil((until - now) / 1_000));

export const clockTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const useCountdown = (until: number) =>
  useSyncExternalStore(
    (notify) => {
      if (secondsUntil(until) === 0) return () => undefined;
      const timer = setInterval(() => {
        notify();
        if (secondsUntil(until) === 0) clearInterval(timer);
      }, TICK_MS);
      return () => clearInterval(timer);
    },
    () => secondsUntil(until),
  );
