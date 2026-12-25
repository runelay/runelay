import type { ShareKind } from "@runelay/shared";
import { canShare, parseShareLink, type ShareKey, shareAccess } from "@runelay/shared/share-crypto";
import { useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api-client";
import { requestOpening } from "@/modules/shares/api/open-share.api";
import { type OpenedItem, openItem } from "@/modules/shares/utils/shared-item";

export type ShareScreen =
  | { step: "opening"; kind?: ShareKind }
  | { step: "insecure" }
  | { step: "gone" }
  | { step: "waiting"; kind: ShareKind; expiresAt: string | null; busy: boolean }
  | { step: "failed"; retryAt: number; confirm: boolean; busy: boolean }
  | { step: "opened"; opened: OpenedItem; oneTime: boolean; expiresAt: string | null };

const OPENING: ShareScreen = { step: "opening" };

let screen: ShareScreen = OPENING;
let link: ShareKey | null = null;
let started = false;
let run = 0;
const listeners = new Set<() => void>();

const show = (next: ShareScreen) => {
  screen = next;
  for (const listener of listeners) listener();
};

const dropFragment = () => window.history.replaceState(window.history.state, "", window.location.pathname);

const load = async (confirm: boolean) => {
  if (!link) return show({ step: "gone" });
  const current = link;
  const attempt = ++run;
  const settle = (next: ShareScreen) => attempt === run && show(next);
  try {
    const answer = await requestOpening(current.id, await shareAccess(current.key), confirm);
    if (attempt !== run) return;
    const { kind, oneTime, expiresAt, sealed } = answer;
    if (!sealed) return settle({ step: "waiting", kind, expiresAt, busy: false });
    if (oneTime) dropFragment();
    if (screen.step === "opening") show({ step: "opening", kind });
    const opened = await openItem(current, kind, sealed);
    settle(opened ? { step: "opened", opened, oneTime, expiresAt } : { step: "gone" });
  } catch (error) {
    if (error instanceof ApiError && error.code === "SHARE_UNAVAILABLE") return settle({ step: "gone" });
    const wait = error instanceof ApiError ? error.retryAfter : 0;
    settle({ step: "failed", retryAt: Date.now() + wait * 1_000, confirm, busy: false });
  }
};

const start = () => {
  started = true;
  link = parseShareLink(window.location);
  if (link && !canShare()) return show({ step: "insecure" });
  show(OPENING);
  void load(false);
};

const followLink = () => {
  if (!window.location.hash) return;
  const next = parseShareLink(window.location);
  if (!next || next.id !== link?.id || next.key !== link.key) start();
};

const forget = () => {
  if (listeners.size > 0) return;
  window.removeEventListener("hashchange", followLink);
  started = false;
  link = null;
  run += 1;
  screen = OPENING;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!started) {
    window.addEventListener("hashchange", followLink);
    start();
  }
  return () => {
    listeners.delete(listener);
    queueMicrotask(forget);
  };
};

export const confirmOpening = () => {
  if (screen.step !== "waiting" || screen.busy) return;
  show({ ...screen, busy: true });
  void load(true);
};

export const retryOpening = () => {
  if (screen.step !== "failed" || screen.busy) return;
  show({ ...screen, busy: true });
  void load(screen.confirm);
};

export const useOpenedShare = () => useSyncExternalStore(subscribe, () => screen);
