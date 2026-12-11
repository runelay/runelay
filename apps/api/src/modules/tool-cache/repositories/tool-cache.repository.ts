import { db } from "@/db/connection";
import { TOOL_CACHE_EXPIRED_BATCH, TOOL_CACHE_MAX_ROWS } from "@/modules/tool-cache/constants/tool-cache.constants";
import type { ToolCacheEntry } from "@/modules/tool-cache/types/tool-cache.types";

export const findCacheTtl = (organizationId: string, source: string) =>
  db
    .query<{ ttl: number | null }, [string, string]>(
      "SELECT cache_ttl_seconds AS ttl FROM sources WHERE organization_id = ? AND name = ?",
    )
    .get(organizationId, source)?.ttl ?? 0;

export const findCachedValue = (organizationId: string, key: string, now: string) =>
  db
    .query<{ value: string }, [string, string, string]>(
      "SELECT value FROM tool_cache WHERE organization_id = ? AND key = ? AND expires_at > ?",
    )
    .get(organizationId, key, now)?.value ?? null;

export const storeCachedValue = (entry: ToolCacheEntry) =>
  db.transaction(() => {
    db.query(
      `DELETE FROM tool_cache WHERE rowid IN (
       SELECT rowid FROM tool_cache WHERE organization_id = ? AND expires_at <= ? LIMIT ${TOOL_CACHE_EXPIRED_BATCH})`,
    ).run(entry.organizationId, entry.createdAt);
    db.query(
      `INSERT OR REPLACE INTO tool_cache (organization_id, key, source, tool, value, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(entry.organizationId, entry.key, entry.source, entry.tool, entry.value, entry.expiresAt, entry.createdAt);
    db.query(
      `DELETE FROM tool_cache WHERE rowid IN (
       SELECT rowid FROM tool_cache WHERE organization_id = ?
       ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET ${TOOL_CACHE_MAX_ROWS})`,
    ).run(entry.organizationId);
  })();

export const clearSourceCache = (organizationId: string, source: string) =>
  db.query("DELETE FROM tool_cache WHERE organization_id = ? AND source = ?").run(organizationId, source);
