import { useSyncExternalStore } from "react";

const desktop = () => window.matchMedia("(min-width: 64rem)");
const isMobileWeb = () => !window.runelayDesktop && !desktop().matches;

const subscribe = (notify: () => void) => {
  const media = desktop();
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

export const useMobileWeb = () => useSyncExternalStore(subscribe, isMobileWeb);

export const attachMobileViewport = (nav: HTMLElement | null) => {
  if (!nav) return;
  const root = document.documentElement;
  const viewport = window.visualViewport;
  const resize = () => {
    const editing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
    const keyboard = viewport && (viewport.scale === 1 || editing) && window.innerHeight - viewport.height > 100;
    root.toggleAttribute("data-mobile-keyboard", Boolean(keyboard));
    if (keyboard) {
      root.style.setProperty("--keyboard-height", `${window.innerHeight - viewport.height - viewport.offsetTop}px`);
      root.style.setProperty("--visible-height", `${viewport.height}px`);
    } else {
      root.style.removeProperty("--keyboard-height");
      root.style.removeProperty("--visible-height");
    }
  };

  root.dataset.mobileNavigation = "";
  resize();
  viewport?.addEventListener("resize", resize);
  viewport?.addEventListener("scroll", resize);

  return () => {
    viewport?.removeEventListener("resize", resize);
    viewport?.removeEventListener("scroll", resize);

    root.removeAttribute("data-mobile-navigation");
    root.removeAttribute("data-mobile-keyboard");
    root.style.removeProperty("--keyboard-height");
    root.style.removeProperty("--visible-height");
  };
};
