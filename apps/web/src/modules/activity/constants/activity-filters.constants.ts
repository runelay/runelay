export const EVENT_KINDS = ["http", "all"] as const;

export const ACTIVITY_KINDS = ["tools", ...EVENT_KINDS] as const;

export const STATUS_OPTIONS = ["all", "ok", "error"] as const;

export const MEMBER_SEARCH_DELAY_MS = 280;

export const ACTIVITY_REFRESH_MS = 15_000;
