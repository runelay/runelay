import { ok } from "@runelay/shared";
import { SECRET_WAIT_BUDGET_MS, SECRET_WAIT_POLL_MS } from "@/modules/secrets/constants/secret-request.constants";
import type { SecretWait, SecretWaitOptions } from "@/modules/secrets/types/secret.types";

const sleep = (ms: number, signal?: AbortSignal) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const timer = setTimeout(resolve, ms);
  const stop = () => resolve();
  signal?.addEventListener("abort", stop, { once: true });
  return promise.finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  });
};

export const createSecretWait = ({
  budgetMs = SECRET_WAIT_BUDGET_MS,
  pollMs = SECRET_WAIT_POLL_MS,
  signal,
  acquireSlot = () => ok(() => undefined),
}: SecretWaitOptions = {}): SecretWait => {
  let waiting = 0;
  let spentMs = 0;
  let startedAt = 0;
  let releaseSlot: (() => void) | null = null;

  const remaining = () => budgetMs - spentMs - (waiting > 0 ? performance.now() - startedAt : 0);

  return {
    enter: () => {
      if (waiting === 0) {
        const slot = acquireSlot();
        if (slot.error) return null;
        releaseSlot = slot.data;
        startedAt = performance.now();
      }
      waiting += 1;
      return () => {
        waiting -= 1;
        if (waiting > 0) return;
        spentMs += performance.now() - startedAt;
        releaseSlot?.();
      };
    },
    pause: async () => {
      const left = remaining();
      if (signal?.aborted || left <= 0) return false;
      await sleep(Math.min(pollMs, left), signal);
      return !signal?.aborted;
    },
  };
};
