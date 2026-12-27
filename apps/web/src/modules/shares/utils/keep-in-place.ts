import { flushSync } from "react-dom";

export const keepInPlace = (node: HTMLElement, change: () => void) => {
  const before = node.getBoundingClientRect().top;
  flushSync(change);
  window.scrollBy({ top: node.getBoundingClientRect().top - before, behavior: "instant" });
};
