export const GUARD_MS = 600;
export const HOLD_MS = 600;
export const MAX_NAME_LENGTH = 64;
export const MAX_ORGANIZATION_LENGTH = 80;
export const MAX_RENDER_ATTEMPTS = 2;
const MAX_RAW_LENGTH = 2_000;
const HIDDEN_CHARACTERS = /[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu;
const REQUEST_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const APPROVALS = new Set(["hour", "always"]);
const DECISIONS = new Set(["approve", "deny", "password"]);
const SETTLED_STATUSES = new Set([200, 404, 409]);

const boundedText = (value) =>
  value.length <= MAX_RAW_LENGTH ? value : `${value.slice(0, MAX_RAW_LENGTH / 2)}…${value.slice(-MAX_RAW_LENGTH / 2)}`;

export const cleanName = (value, limit = MAX_NAME_LENGTH) => {
  if (typeof value !== "string") return null;
  const characters = Array.from(boundedText(value).replace(HIDDEN_CHARACTERS, " ").replace(/\s+/g, " ").trim());
  if (characters.length <= limit) return characters.join("") || null;
  const tail = Math.floor(limit / 2);
  return `${characters.slice(0, limit - 1 - tail).join("")}…${characters.slice(-tail).join("")}`;
};

export const readRequest = (raw) => {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !REQUEST_ID.test(raw.id)) return null;
  if (raw.status !== "pending" || !APPROVALS.has(raw.approval)) return null;
  return {
    id: raw.id,
    agent: cleanName(raw.apiKeyName),
    secret: cleanName(raw.secretName),
    organization: cleanName(raw.organizationName, MAX_ORGANIZATION_LENGTH),
    approval: raw.approval,
    expiresAt: typeof raw.expiresAt === "string" ? raw.expiresAt : null,
  };
};

const signature = (item) => (item ? JSON.stringify(item) : null);

export const createApprovalQueue = () => {
  let items = [];
  const dismissed = new Map();
  const failures = new Map();
  const settled = new Set();
  const failuresOf = (item) => failures.get(item.id) ?? 0;
  const drop = (id) => {
    items = items.filter((item) => item.id !== id);
    dismissed.delete(id);
    failures.delete(id);
  };
  return {
    update: (raws) => {
      const listed = new Map();
      for (const item of raws.map(readRequest)) if (item && !listed.has(item.id)) listed.set(item.id, item);
      for (const id of settled) if (!listed.has(id)) settled.delete(id);
      for (const id of dismissed.keys()) if (!listed.has(id)) dismissed.delete(id);
      for (const id of failures.keys()) if (!listed.has(id)) failures.delete(id);
      items = [...listed.values()].filter((item) => !settled.has(item.id));
    },
    next: () =>
      items
        .filter((item) => dismissed.get(item.id) !== signature(item) && failuresOf(item) < MAX_RENDER_ATTEMPTS)
        .reduce((best, item) => (best && failuresOf(best) <= failuresOf(item) ? best : item), null),
    fail: (item) => failures.set(item.id, failuresOf(item) + 1),
    dismiss: (item) => dismissed.set(item.id, signature(item)),
    restore: () => {
      dismissed.clear();
      failures.clear();
    },
    settle: (id) => {
      settled.add(id);
      drop(id);
    },
    count: () => items.length,
  };
};

export const createSecretApproval = ({
  view,
  person,
  describe,
  sendDecision,
  onCount = () => {},
  now = Date.now,
  holdMs = HOLD_MS,
  log = () => {},
}) => {
  const queue = createApprovalQueue();
  let target = null;
  let current = null;
  let attempt = null;
  let ticket = 0;
  let focus = false;
  let counted = 0;
  let stopped = false;
  let holding = false;

  const abandon = () => {
    ticket += 1;
    attempt?.abort();
    attempt = null;
    current = null;
    target = null;
  };

  const reportCount = () => {
    const count = queue.count();
    if (count === counted) return;
    counted = count;
    onCount(count);
  };

  const present = async () => {
    if (stopped || holding) return;
    const next = queue.next();
    if (signature(next) === signature(target)) return;
    abandon();
    view.hide();
    if (!next) {
      focus = false;
      return;
    }
    target = next;
    const run = ticket;
    try {
      const method = await person.method();
      if (run !== ticket) return;
      const payload = await describe(next, method);
      if (run !== ticket) return;
      const entry = { item: next, method, shownAt: null, sending: false };
      current = entry;
      const withFocus = focus;
      focus = false;
      const shown = await view.show(payload, { focus: withFocus });
      if (run !== ticket) return;
      if (!shown) throw new Error("window did not open");
      entry.shownAt = now();
    } catch (error) {
      if (run !== ticket) return;
      log(`approval window: ${error instanceof Error ? error.message : error}`);
      queue.fail(next);
      abandon();
      view.hide();
      await present();
    }
  };

  const holdThenPresent = async () => {
    holding = true;
    await new Promise((resolve) => setTimeout(resolve, holdMs));
    holding = false;
    await present();
  };

  const verified = async (entry, method) => {
    if (method === "button") return "confirmed";
    const own = new AbortController();
    attempt = own;
    const outcome = await Promise.resolve()
      .then(() => person.confirm({ signal: own.signal, method }))
      .catch(() => "unavailable");
    if (attempt !== own || own.signal.aborted || current !== entry) return "stale";
    attempt = null;
    return outcome === "confirmed" || outcome === "cancelled" ? outcome : "unavailable";
  };

  const decide = async (id, decision) => {
    const entry = current;
    if (stopped || !entry || entry.item.id !== id) return "stale";
    if (!DECISIONS.has(decision) || (decision === "password" && entry.method !== "touchView")) return "invalid";
    if (entry.sending) return "busy";
    if (entry.shownAt === null || now() - entry.shownAt < GUARD_MS) return "early";
    const approving = decision !== "deny";
    if (approving) {
      if (attempt) return "busy";
      const outcome = await verified(entry, decision === "password" ? "password" : entry.method);
      if (outcome !== "confirmed") return outcome;
    } else {
      attempt?.abort();
      attempt = null;
    }
    entry.sending = true;
    const status = await Promise.resolve()
      .then(() => sendDecision(id, approving ? "approve" : "deny"))
      .catch(() => 0);
    if (!SETTLED_STATUSES.has(status)) {
      entry.sending = false;
      return status === 401 ? "signedOut" : "failed";
    }
    queue.settle(id);
    reportCount();
    const approved = approving && status === 200;
    if (approved && current === entry) holdThenPresent();
    else present();
    return approved || !approving ? "done" : "gone";
  };

  return {
    update: (raws) => {
      if (stopped) return;
      queue.update(raws);
      reportCount();
      return present();
    },
    open: () => {
      queue.restore();
      if (current) return current.shownAt === null ? undefined : view.focus();
      focus = queue.next() !== null;
      return present();
    },
    dismiss: (id = current?.item.id) => {
      if (!current || current.item.id !== id) return;
      queue.dismiss(current.item);
      return present();
    },
    decide,
    isShown: (id) => Boolean(current) && current.item.id === id,
    count: () => queue.count(),
    stop: () => {
      stopped = true;
      abandon();
      view.hide();
    },
  };
};
