import { useSyncExternalStore } from "react";

const OPEN_DIALOG = "body > [role=dialog][data-state=open]";

const subscribe = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.body, { childList: true });
  return () => observer.disconnect();
};

export const useDialogOpen = () => useSyncExternalStore(subscribe, () => document.querySelector(OPEN_DIALOG) !== null);
