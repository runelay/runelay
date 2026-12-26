import type { ApprovalStatus } from "@runelay/shared";

export const APPROVAL_POLL_MS = 5_000;

export const OPEN_APPROVAL_STATUSES: readonly ApprovalStatus[] = ["pending", "approved"];

export const TEMPORARY_REFUSALS: readonly number[] = [408, 429];
