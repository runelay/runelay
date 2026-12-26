import { type ShouldBlockFn, useBlocker } from "@tanstack/react-router";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import {
  clearDraftLoss,
  type DraftLossAction,
  readDraftLoss,
  watchDraftLoss,
} from "@/modules/drafts/stores/draft-loss.store";

const watchNothing = () => () => undefined;

export interface DraftGuard {
  asking: boolean;
  ask: (unsaved: boolean, action: () => void) => void;
  keep: () => void;
  discard: () => void;
}

export const useDraftGuard = (draft: object | string | null, onLeave: () => void): DraftGuard => {
  const dirty = draft !== null;
  const released = useRef<object | string | null>(null);
  const losesDraft = useCallback<ShouldBlockFn>(
    ({ next }) => next.pathname !== "/login" && released.current !== draft,
    [draft],
  );
  const blocker = useBlocker({
    shouldBlockFn: losesDraft,
    enableBeforeUnload: dirty,
    disabled: !dirty,
    withResolver: true,
  });
  const requested = useSyncExternalStore(dirty ? watchDraftLoss : watchNothing, readDraftLoss);
  const external = dirty ? requested : null;
  const [action, setAction] = useState<(() => void) | null>(null);

  const ask = (unsaved: boolean, next: () => void) => {
    if (unsaved) {
      setAction(() => next);
      return;
    }
    next();
  };

  const runExternal = async (run: DraftLossAction) => {
    released.current = draft;
    try {
      await run();
    } catch {
      released.current = null;
      return;
    }
    onLeave();
  };

  const keep = () => {
    setAction(null);
    if (external) clearDraftLoss();
    blocker.reset?.();
  };

  const discard = () => {
    setAction(null);
    action?.();
    if (external) {
      clearDraftLoss();
      void runExternal(external);
    }
    if (blocker.status !== "blocked") return;
    onLeave();
    blocker.proceed();
  };

  return {
    asking: action !== null || external !== null || blocker.status === "blocked",
    ask,
    keep,
    discard,
  };
};
