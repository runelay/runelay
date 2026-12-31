type Step = 1 | -1;

const BUSY = "input, textarea, select, [contenteditable=true], [role=dialog], [role=menu], [role=tablist]";

const VERTICAL = ["ArrowUp", "ArrowDown"];

export const onPairKeys =
  (keys: Record<string, Step | undefined>, move: (step: Step) => void) => (node: HTMLElement | null) => {
    if (!node) return;
    const listen = (event: KeyboardEvent) => {
      const step = keys[event.key];
      if (!step || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(BUSY)) return;
      if (VERTICAL.includes(event.key) && !node.contains(document.activeElement)) return;
      event.preventDefault();
      move(step);
    };
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  };
