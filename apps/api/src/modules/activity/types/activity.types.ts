import type { ActivityCallsStatsView, ActivityCallView, ErrorCode, ShareKind } from "@runelay/shared";

export interface TrackedItem {
  folderId: string | null;
  privateOwnerId: string | null;
}

export interface ToolCallRecord {
  organizationId: string;
  apiKeyId: string | null;
  callerUserId: string | null;
  source: string;
  tool: string;
  itemBefore?: TrackedItem | null;
  sharedItem?: { kind: ShareKind; id: string; creatorId: string };
  ok: boolean;
  errorCode?: ErrorCode | null;
  cached?: boolean;
  durationMs: number;
}

export interface AgentOutputRecord {
  organizationId: string;
  apiKeyId: string | null;
  userId: string | null;
  chars: number;
}

export interface AuthorScope {
  viewerId: string | null;
  seesEveryone: boolean;
}

export interface UsageScope extends AuthorScope {
  organizationId: string;
  apiKeyId: string | null;
}

export type ActivityPrincipal = Omit<UsageScope, "seesEveryone">;

export interface AuthorRow {
  authors: number;
  unattributed: number;
  authorId: string | null;
  authorName: string | null;
  authorEmail: string | null;
  authorImage: string | null;
}

export interface CallRow extends AuthorRow, Omit<ActivityCallView, "ok" | "cached" | "keyRevoked" | "member"> {
  ok: 0 | 1;
  cached: 1 | null;
  keyRevoked: 0 | 1;
}

export type CallsStatsRow = Omit<ActivityCallsStatsView, "errorRate">;

export interface UsageGroupSql {
  callId: string;
  outputId: string;
  name: string;
  image: string;
  revoked: string;
  join: string;
}

export interface UsageRow extends AuthorRow {
  id: string;
  name: string | null;
  image: string | null;
  calls: number;
  errors: number;
  previous: number;
  estimatedTokens: number | null;
  lastUsedAt: string | null;
  revoked: 0 | 1;
  total: number;
}

export interface ActivityBucketRow {
  day: string;
  source: string;
  tool: string;
  calls: number;
  errors: number;
  durationMs: number;
  lastUsedAt: string;
}

export interface OnboardingRow {
  source: 0 | 1;
  api_key: 0 | 1;
  agent: 0 | 1;
  completed: number;
}
