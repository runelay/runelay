const FADE = { duration: 320, easing: "ease-in-out" };
const TRANSPARENT = new Set(["transparent", "rgba(0, 0, 0, 0)"]);

let onScreen = 0;

export const skeletonOnScreen = () => onScreen > 0;

const surfaceBehind = (node: Element | null): string => {
  if (!node) return "var(--background)";
  const { backgroundColor } = getComputedStyle(node);
  return TRANSPARENT.has(backgroundColor) ? surfaceBehind(node.parentElement) : backgroundColor;
};

const dissolve = (node: HTMLElement, parent: HTMLElement, clocks: Array<Animation["currentTime"]>, box: DOMRect) => {
  const top = box.top - parent.getBoundingClientRect().top;
  const left = box.left - parent.getBoundingClientRect().left;
  const anchored = getComputedStyle(parent).position !== "static";
  const surface = surfaceBehind(parent);

  if (!anchored) parent.style.position = "relative";
  parent.append(node);
  const bare = TRANSPARENT.has(getComputedStyle(node).backgroundColor);
  if (bare) node.style.backgroundColor = surface;
  Object.assign(node.style, {
    position: "absolute",
    top: `${top}px`,
    left: `${left}px`,
    width: `${box.width}px`,
    maxWidth: "none",
    minHeight: `${bare ? Math.max(box.height, parent.clientHeight - top) : box.height}px`,
    margin: "0",
    zIndex: "30",
    pointerEvents: "none",
  });
  node.setAttribute("aria-hidden", "true");
  node.getAnimations({ subtree: true }).forEach((animation, index) => {
    animation.currentTime = clocks[index] ?? 0;
  });
  node.animate([{ opacity: 1 }, { opacity: 0 }], { ...FADE, fill: "forwards" }).onfinish = () => {
    node.remove();
    if (!anchored) parent.style.position = "";
  };
};

export const trackSkeleton = (node: HTMLElement | null) => {
  if (!node) return;
  onScreen += 1;
  return () => {
    onScreen -= 1;
    const parent = node.parentElement;
    if (typeof node.getAnimations !== "function" || typeof node.animate !== "function") return;
    if (!parent || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = node.getBoundingClientRect();
    const offset = parent.getBoundingClientRect();
    const clocks = node.getAnimations({ subtree: true }).map((animation) => animation.currentTime);
    queueMicrotask(() => {
      if (node.isConnected || !parent.isConnected) return;
      const moved = parent.getBoundingClientRect();
      box.x += moved.x - offset.x;
      box.y += moved.y - offset.y;
      dissolve(node, parent, clocks, box);
    });
  };
};
