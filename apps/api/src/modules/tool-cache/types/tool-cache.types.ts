export interface ToolCacheEntry {
  organizationId: string;
  key: string;
  source: string;
  tool: string;
  value: string;
  expiresAt: string;
  createdAt: string;
}

export interface ToolCacheLookup {
  key: string;
  ttlSeconds: number;
  hit: { value: unknown } | null;
}
