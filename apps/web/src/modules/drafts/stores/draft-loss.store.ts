export type DraftLossAction = () => unknown;

const watchers = new Set<() => void>();
let pending: DraftLossAction | null = null;

const change = (next: DraftLossAction | null) => {
  pending = next;
  for (const notify of watchers) notify();
};

export const watchDraftLoss = (notify: () => void) => {
  watchers.add(notify);
  return () => {
    watchers.delete(notify);
    if (watchers.size === 0) pending = null;
  };
};

export const readDraftLoss = () => pending;

export const clearDraftLoss = () => change(null);

export const beforeDraftLoss = (action: DraftLossAction) => {
  if (watchers.size > 0) {
    change(action);
    return;
  }
  Promise.resolve(action()).catch(() => undefined);
};
