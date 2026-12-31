import { attemptSync, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { backfillSignals } from "@/modules/knowledge/repositories/signal.repository";
import { describeError } from "@/shared/utils/safe-error";

const BATCH = 256;
const COMPACT_AFTER_DAYS = 30;
const DELETE_AFTER_DAYS = 60;
const DAY_MS = 86_400_000;
const FIRST_SWEEP_MS = 2_000;
const BUSY_MS = 5_000;
const RETRY_MS = 60_000;
const IDLE_MS = 60 * 60_000;

const daysAgo = (days: number, now: number) => new Date(now - days * DAY_MS).toISOString();

export const sweepKnowledge = (now = Date.now()): Result<boolean> =>
  attemptSync(() => {
    const recent = daysAgo(COMPACT_AFTER_DAYS, now);
    const expired = daysAgo(DELETE_AFTER_DAYS, now);
    const indexing = backfillSignals();
    const changes = db.transaction(() => [
      db
        .query(
          `DELETE FROM knowledge_events WHERE id IN (
             SELECT id FROM knowledge_events WHERE at < ? ORDER BY at LIMIT ${BATCH})`,
        )
        .run(expired).changes,
      db
        .query(
          `DELETE FROM knowledge_events WHERE id IN (
             SELECT id FROM knowledge_events WHERE compact = 0 AND at < ? AND event = 'review'
             ORDER BY at LIMIT ${BATCH})`,
        )
        .run(recent).changes,
      db
        .query(
          `UPDATE knowledge_events SET compact = 1, actor_id = NULL, agent_id = NULL, subject = NULL, revision = NULL,
             outcome = NULL, origin = 'server', at = substr(at, 1, 10) || 'T00:00:00.000Z'
           WHERE id IN (SELECT id FROM knowledge_events WHERE compact = 0 AND at < ? ORDER BY at LIMIT ${BATCH})`,
        )
        .run(recent).changes,
      db
        .query(
          `DELETE FROM knowledge_proposals WHERE rowid IN (
             SELECT rowid FROM knowledge_proposals WHERE state = 'draft' AND updated_at < ?
             ORDER BY updated_at LIMIT ${BATCH})`,
        )
        .run(recent).changes,
    ])();
    return indexing || changes.some((count) => count >= BATCH);
  }, "STORAGE_FAILED");

const sweepAndSchedule = () => {
  const swept = sweepKnowledge();
  if (swept.error) console.error(describeError(swept.error));
  setTimeout(sweepAndSchedule, swept.error ? RETRY_MS : swept.data ? BUSY_MS : IDLE_MS).unref();
};

export const startKnowledgeMaintenance = () => {
  setTimeout(sweepAndSchedule, FIRST_SWEEP_MS).unref();
};
