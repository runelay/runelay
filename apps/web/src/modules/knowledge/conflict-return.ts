import type { KnowledgeConflictIds } from "@runelay/shared";

let opened: string | null = null;

export const pairId = ({ itemId, otherId }: KnowledgeConflictIds) => `${itemId}:${otherId}`;

export const rememberPair = (ids: KnowledgeConflictIds) => {
  opened = pairId(ids);
};

export const returnToPair = (id: string) => (node: HTMLElement | null) => {
  if (!node || opened !== id) return;
  opened = null;
  requestAnimationFrame(() => {
    node.scrollIntoView({ block: "center" });
    node.focus({ preventScroll: true });
  });
};
