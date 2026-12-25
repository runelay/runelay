import { randomUUID } from "node:crypto";
import { GUARD_MS, HOLD_MS } from "./secret-approval.js";

export const PROMPT_LIMIT_MS = 85_000;
const RETRY_OUTCOMES = new Set(["cancelled", "unavailable"]);

export const createDeviceGate = ({ cooldownMs, repeatMs, now = () => performance.now() }) => {
  let running = false;
  let lastMissAt = null;
  let blockedUntil = 0;

  const miss = (openedAt) => {
    const repeated = lastMissAt !== null && openedAt - lastMissAt < repeatMs;
    lastMissAt = now();
    if (!repeated) return null;
    blockedUntil = lastMissAt + cooldownMs;
    return cooldownMs;
  };

  return {
    run: async ({ prepare, ask }) => {
      if (running) return { outcome: "busy", retryAfterMs: null };
      const left = Math.ceil(blockedUntil - now());
      if (left > 0) return { outcome: "cooldown", retryAfterMs: left };
      running = true;
      try {
        const prepared = await prepare();
        if (prepared.error) return { outcome: prepared.error, retryAfterMs: null };
        const openedAt = now();
        let touched = false;
        const run = (signal, commit) =>
          prepared.run(signal, () => {
            touched = true;
            commit();
          });
        const { outcome, value } = await ask({ ...prepared, run });
        if (outcome === "confirmed") lastMissAt = null;
        return { outcome, value, retryAfterMs: outcome === "confirmed" || touched ? null : miss(openedAt) };
      } finally {
        running = false;
      }
    },
  };
};

export const createDevicePrompt = ({ view, pause, resume, now = Date.now, holdMs = HOLD_MS, limitMs = PROMPT_LIMIT_MS }) => {
  let current = null;

  const giveUp = (entry, outcome) => {
    if (entry.committed) return false;
    finish(entry, { outcome });
    return true;
  };

  const finish = (entry, result) => {
    if (current !== entry) return;
    current = null;
    clearTimeout(entry.timer);
    entry.attempt?.abort();
    view.hide();
    entry.resolve(result);
  };

  return {
    owns: (id) => current?.id === id,
    ask: async ({ payload, run }) => {
      if (current) return { outcome: "busy" };
      const entry = { id: randomUUID(), run, shownAt: null, attempt: null, committed: false, resolve: null, timer: null };
      const answered = new Promise((resolve) => {
        entry.resolve = resolve;
      });
      current = entry;
      pause();
      entry.timer = setTimeout(() => giveUp(entry, "expired"), limitMs);
      try {
        const shown = await view.show({ ...payload, id: entry.id }, { focus: true });
        if (shown) entry.shownAt = now();
        else finish(entry, { outcome: "cancelled" });
      } catch {
        finish(entry, { outcome: "failed" });
      }
      const result = await answered;
      resume();
      return result;
    },
    decide: async (id, decision) => {
      const entry = current;
      if (!entry || entry.id !== id) return "stale";
      if (decision !== "approve" && decision !== "deny") return "invalid";
      if (entry.shownAt === null || now() - entry.shownAt < GUARD_MS) return "early";
      if (decision === "deny") return giveUp(entry, "denied") ? "done" : "busy";
      if (entry.attempt) return "busy";
      const attempt = new AbortController();
      entry.attempt = attempt;
      const result = await Promise.resolve()
        .then(() =>
          entry.run(attempt.signal, () => {
            entry.committed = true;
          }),
        )
        .catch(() => ({ outcome: "failed" }));
      if (current !== entry) return "stale";
      if (RETRY_OUTCOMES.has(result.outcome)) {
        entry.attempt = null;
        return result.outcome;
      }
      if (result.outcome !== "confirmed") {
        finish(entry, result);
        return "stale";
      }
      setTimeout(() => finish(entry, result), holdMs);
      return "done";
    },
    cancel: (id = current?.id) => {
      if (current && current.id === id) giveUp(current, "denied");
    },
  };
};
