export const TIMELINE_EVENT_VALUES = ["created", "edited", "decision"] as const;

export type TimelineEvent = (typeof TIMELINE_EVENT_VALUES)[number];
