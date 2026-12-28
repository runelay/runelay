const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

export const optionStep = (ids: readonly string[], activeId: string | undefined, key: string) => {
  const step = STEPS[key];
  if (step === undefined || ids.length === 0) return undefined;
  const current = Math.max(0, ids.indexOf(activeId ?? ""));
  return ids[(current + step + ids.length) % ids.length];
};
