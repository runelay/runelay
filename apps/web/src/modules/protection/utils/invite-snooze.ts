const DAY_MS = 86_400_000;
const SNOOZE_DAYS = 7;

export const snoozeDate = (now: number) => new Date(now).toISOString().slice(0, 10);

export const isSnoozed = (stored: string | null, now: number) => {
  const since = now - Date.parse(stored ?? "");
  return since >= 0 && since < SNOOZE_DAYS * DAY_MS;
};
