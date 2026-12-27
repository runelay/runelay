import { env } from "@/config/env";
import {
  type HistoryPolicy,
  MAX_HISTORY_BATCH,
  pruneHistoryBatch,
} from "@/modules/activity/repositories/retention.repository";
import { describeError } from "@/shared/utils/safe-error";

const MIN_BATCH = 8;
const TARGET_MS = 8;
const SWEEP_MS = 60 * 60_000;

const jobsFor = (table: HistoryPolicy["table"], policies: Map<string, number>) =>
  Array.from(policies, ([organizationId, days]) => ({ table, organizationId, days, limit: 32, due: 0 }));

export const startHistoryRetention = (isBusy: () => boolean) => {
  const jobs = [
    ...jobsFor("tool_calls", env.RUNELAY_TOOL_CALL_RETENTION_DAYS),
    ...jobsFor("audit_events", env.RUNELAY_AUDIT_EVENT_RETENTION_DAYS),
  ];
  if (!jobs.length) return;

  let cursor = 0;
  const tick = () => {
    const now = performance.now();
    let delay = SWEEP_MS;
    for (let visited = 0; visited < jobs.length; visited++) {
      const job = jobs[cursor];
      cursor = (cursor + 1) % jobs.length;
      if (!job) continue;
      if (job.due > now) {
        delay = Math.min(delay, job.due - now);
        continue;
      }
      const busy = isBusy();
      const limit = busy ? MIN_BATCH : job.limit;
      const result = pruneHistoryBatch(job, limit);
      const slow = performance.now() - now >= TARGET_MS;
      if (result.error) {
        console.error(describeError(result.error));
        job.due = now + 60_000;
      } else if (result.data < limit) {
        job.due = now + SWEEP_MS;
      }
      const reduce = busy || slow || result.error;
      job.limit = reduce ? Math.max(MIN_BATCH, limit / 2) : Math.min(MAX_HISTORY_BATCH, limit * 2);
      delay = reduce ? 2_000 : 250;
      break;
    }
    setTimeout(tick, Math.ceil(delay)).unref();
  };
  setTimeout(tick, 30_000).unref();
};
