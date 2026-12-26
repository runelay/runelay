const ROW = "grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5";

export const ACTIVITY_GRID = {
  calls: `${ROW} @3xl:grid-cols-[1.25rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_4.5rem_8.5rem] @4xl:grid-cols-[1.25rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem_8.5rem]`,
  events: `${ROW} @3xl:grid-cols-[1.25rem_minmax(0,1.5fr)_minmax(0,1fr)_4.5rem_8.5rem] @4xl:grid-cols-[1.25rem_minmax(0,1.5fr)_minmax(0,1fr)_7.5rem_8.5rem]`,
} as const;
