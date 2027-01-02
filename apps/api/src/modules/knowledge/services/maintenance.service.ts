import { attemptSync, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { backfillSignals } from "@/modules/knowledge/repositories/signal.repository";
import { describeError } from "@/shared/utils/safe-error";

const MAX_BATCH = 256;
const BUSY_BATCH = 96;
const MIN_BATCH = 8;
const SIGNAL_WEIGHT = 8;
const TARGET_MS = 8;
const COMPACT_AFTER_DAYS = 30;
const DELETE_AFTER_DAYS = 60;
const DAY_MS = 86_400_000;
const FIRST_SWEEP_MS = 2_000;
const NEXT_BATCH_MS = 250;
const BUSY_MS = 500;
const RETRY_MS = 60_000;
const IDLE_MS = 60 * 60_000;

const daysAgo = (days: number, now: number) => new Date(now - days * DAY_MS).toISOString();

const DETAIL_PAGE = `SELECT id FROM knowledge_events WHERE compact = 0 AND at >= ? AND at < ?
  ORDER BY at, event LIMIT ?`;

export const sweepKnowledge = (now = Date.now(), limit = MAX_BATCH): Result<boolean> =>
  attemptSync(() => {
    const recent = daysAgo(COMPACT_AFTER_DAYS, now);
    const expired = daysAgo(DELETE_AFTER_DAYS, now);
    const indexing = backfillSignals(Math.max(1, Math.floor(limit / SIGNAL_WEIGHT)));
    return db.transaction(() => {
      const purged = db
        .query(
          `DELETE FROM knowledge_events WHERE id IN (
             SELECT id FROM knowledge_events WHERE at < ? ORDER BY at LIMIT ?)`,
        )
        .run(expired, limit).changes;
      const reviews = db
        .query(`DELETE FROM knowledge_events WHERE event = 'review' AND id IN (${DETAIL_PAGE})`)
        .run(expired, recent, limit).changes;
      const compacted = db
        .query(
          `UPDATE knowledge_events SET compact = 1, actor_id = NULL, agent_id = NULL, subject = NULL, revision = NULL,
             outcome = NULL, origin = 'server', at = substr(at, 1, 10) || 'T00:00:00.000Z'
           WHERE event <> 'review' AND id IN (${DETAIL_PAGE})`,
        )
        .run(expired, recent, limit).changes;
      const drafts = db
        .query(
          `DELETE FROM knowledge_proposals WHERE rowid IN (
             SELECT rowid FROM knowledge_proposals WHERE state = 'draft' AND updated_at < ?
             ORDER BY updated_at LIMIT ?)`,
        )
        .run(recent, limit).changes;
      return indexing || purged >= limit || reviews + compacted >= limit || drafts >= limit;
    })();
  }, "STORAGE_FAILED");

export const startKnowledgeMaintenance = (isBusy: () => boolean = () => false) => {
  let limit = MAX_BATCH;
  const tick = () => {
    const busy = isBusy();
    const batch = busy ? Math.min(limit, BUSY_BATCH) : limit;
    const start = performance.now();
    const swept = sweepKnowledge(Date.now(), batch);
    const slow = performance.now() - start >= TARGET_MS;
    limit = slow ? Math.max(MIN_BATCH, batch / 2) : Math.min(MAX_BATCH, limit * 2);
    if (swept.error) console.error(describeError(swept.error));
    const next = busy || slow ? BUSY_MS : NEXT_BATCH_MS;
    setTimeout(tick, swept.error ? RETRY_MS : swept.data ? next : IDLE_MS).unref();
  };
  setTimeout(tick, FIRST_SWEEP_MS).unref();
};
