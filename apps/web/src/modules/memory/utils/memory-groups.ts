import type { MemoryListItemView } from "@runelay/shared";

type MemoryGroupId = "pinned" | "today" | "week" | "month" | "earlier";

type Dated = Pick<MemoryListItemView, "pinned" | "updatedAt">;

const groupStarts = (now: number) => {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const week = new Date(today);
  week.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const month = new Date(today);
  month.setDate(1);
  return { today: today.getTime(), week: week.getTime(), month: month.getTime() };
};

export const groupMemories = <T extends Dated>(memories: T[], now = Date.now()) => {
  const starts = groupStarts(now);
  const groups = new Map<MemoryGroupId, T[]>();
  const groupOf = ({ pinned, updatedAt }: T): MemoryGroupId => {
    if (pinned) return "pinned";
    const at = Date.parse(updatedAt);
    if (at >= starts.today) return "today";
    if (at >= starts.week) return "week";
    return at >= starts.month ? "month" : "earlier";
  };
  for (const memory of memories) {
    const id = groupOf(memory);
    const group = groups.get(id);
    if (group) group.push(memory);
    else groups.set(id, [memory]);
  }
  return [...groups].map(([id, items]) => ({ id, items }));
};
