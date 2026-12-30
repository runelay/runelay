export const GUARD_MS = 600;
export const HOLD_MS = 600;
export const MAX_NAME_LENGTH = 64;
export const MAX_ORGANIZATION_LENGTH = 80;
export const MAX_DESTINATION_LENGTH = 300;
export const MAX_RENDER_ATTEMPTS = 2;
const MAX_RAW_LENGTH = 2_000;
const MAX_SECRET_LENGTH = 300;
const HIDDEN_CHARACTERS = /[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu;
const VISIBLE_CHARACTER = /(?![…\u2800\u{1D159}])[\p{L}\p{N}\p{P}\p{S}]/u;
const REQUEST_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const APPROVALS = new Set(["hour", "always"]);
const DECISIONS = new Set(["approve", "deny", "password"]);
const CONFIRM_FAILURES = new Set(["cancelled", "fingersChanged", "refused", "signedOut", "failed", "changed"]);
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

const visibleName = (name) => {
  if (typeof name !== "string" || cleanName(name, MAX_SECRET_LENGTH) !== name) return null;
  return VISIBLE_CHARACTER.test(cleanName(name)) ? name : null;
};

export const secretNameOf = (item, challenge) => {
  if (!challenge) return visibleName(item.listedName);
  const fields = new Map(challenge.fields.map(({ name, value }) => [name, value]));
  if (fields.size !== challenge.fields.length || fields.get("mode") !== item.approval) return null;
  if ((fields.get("key") || null) !== item.agentName || (fields.get("destination") || null) !== item.destination) return null;
  if (item.vault !== undefined && (fields.get("vault") || "personal") !== (item.vault ?? "personal")) return null;
  if (item.keyPrefix && fields.get("keyPrefix") !== item.keyPrefix) return null;
  const signed = visibleName(fields.get("secret"));
  return item.listedName === null || item.listedName === signed ? signed : null;
};

const readDestination = ({ destination }) =>
  typeof destination === "string" ? cleanName(destination, MAX_DESTINATION_LENGTH) : null;

export const readRequest = (raw) => {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !REQUEST_ID.test(raw.id)) return null;
  if (raw.status !== "pending" || !APPROVALS.has(raw.approval)) return null;
  const destination = readDestination(raw);
  if (raw.destination && !destination) return null;
  const secret = cleanName(visibleName(raw.secretName));
  return {
    id: raw.id,
    agent: cleanName(raw.apiKeyName),
    agentName: raw.apiKeyName || null,
    keyPrefix: raw.apiKeyStart ?? null,
    vault: raw.vaultName,
    secret,
    listedName: raw.secretName === "" ? null : raw.secretName ?? null,
    purpose: raw.purpose ?? "read",
    organization: cleanName(raw.organizationName, MAX_ORGANIZATION_LENGTH),
    destination,
    approval: raw.approval,
    subject: JSON.stringify([raw.organizationId, raw.apiKeyId, raw.vaultName ?? null, raw.secretName || null, raw.destination || null, secret ? null : raw.id]),
    createdAt: Date.parse(raw.createdAt) || 0,
    expiresAt: typeof raw.expiresAt === "string" ? raw.expiresAt : null,
  };
};

const signature = (item) => (item ? JSON.stringify(item) : null);

const identifyRequest = async (item, plan, loadRequest) => {
  if (item.listedName !== null || item.purpose !== "read" || !loadRequest) return item;
  if (plan.challenge || plan.method === "device" || plan.method === "panel") return item;
  const { status, data } = await loadRequest(item.id);
  if (status !== 200 || !data) return item;
  const listed = readRequest({ ...data, secretName: item.listedName });
  return signature(listed) === signature(item) ? readRequest(data) : item;
};

export const createApprovalQueue = () => {
  let items = [];
  const dismissed = new Map();
  const failures = new Map();
  const settled = new Set();
  const failuresOf = (item) => failures.get(item.id) ?? 0;
  const isDismissed = (item) => dismissed.get(item.id) === signature(item);
  const isShowable = (item) => !isDismissed(item) && failuresOf(item) < MAX_RENDER_ATTEMPTS;
  const find = (id) => items.find((item) => item.id === id);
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
      items = [...listed.values()]
        .filter((item) => !settled.has(item.id))
        .sort((left, right) => left.createdAt - right.createdAt);
    },
    next: () =>
      items
        .filter(isShowable)
        .reduce((best, item) => (best && failuresOf(best) <= failuresOf(item) ? best : item), null),
    has: (id) => Boolean(find(id)),
    keeps: (item, confirming) => {
      const listed = find(item.id);
      if (listed) return signature(listed) === signature(item) && isShowable(item);
      if (!confirming || isDismissed(item)) return false;
      return items.some(({ subject, createdAt }) => subject === item.subject && createdAt > item.createdAt);
    },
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
    waiting: () => [...items],
  };
};

export const createSecretApproval = ({
  view,
  person,
  describe,
  loadRequest,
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
  let reported = "[]";
  let stopped = false;
  let holding = false;
  let paused = false;

  const abandon = () => {
    ticket += 1;
    attempt?.abort();
    attempt = null;
    current = null;
    target = null;
  };

  const reportCount = () => {
    const waiting = JSON.stringify(queue.waiting());
    if (waiting === reported) return;
    reported = waiting;
    onCount(queue.count());
  };

  const present = async () => {
    if (stopped || holding || paused) return;
    if (target && queue.keeps(target, attempt !== null)) return;
    const next = queue.next();
    if (!next && !target) return;
    abandon();
    view.hide();
    if (!next) {
      focus = false;
      return;
    }
    target = next;
    const run = ticket;
    try {
      const chosen = await person.method(next);
      if (run !== ticket) return;
      const plan = typeof chosen === "string" ? { method: chosen } : chosen;
      const identified = await identifyRequest(next, plan, loadRequest);
      if (run !== ticket) return;
      const named = secretNameOf(identified, plan.challenge);
      const method = named && (plan.method !== "device" || plan.challenge) ? plan.method : "panel";
      const payload = await describe(identified, method, plan);
      if (run !== ticket) return;
      const entry = { item: next, method, plan, shownAt: null, sending: false };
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
    if (method === "button") return { outcome: "confirmed" };
    const own = new AbortController();
    attempt = own;
    const answer = await Promise.resolve()
      .then(() => person.confirm({ signal: own.signal, method, plan: entry.plan, id: entry.item.id }))
      .catch(() => "unavailable");
    if (attempt !== own || own.signal.aborted || current !== entry) return { outcome: "stale" };
    attempt = null;
    const { outcome, proof } = answer && typeof answer === "object" ? answer : { outcome: answer };
    if (outcome === "confirmed" && (method === "device") === Boolean(proof)) return { outcome, proof };
    return { outcome: CONFIRM_FAILURES.has(outcome) ? outcome : "unavailable" };
  };

  const decide = async (id, decision) => {
    const entry = current;
    if (stopped || !entry || entry.item.id !== id) return "stale";
    if (!DECISIONS.has(decision) || (decision === "password" && entry.method !== "touchView")) return "invalid";
    if (entry.sending) return "busy";
    if (entry.shownAt === null || now() - entry.shownAt < GUARD_MS) return "early";
    const approving = decision !== "deny";
    if (approving && entry.method === "panel") return "invalid";
    let proof;
    if (approving) {
      if (attempt) return "busy";
      const answer = await verified(entry, decision === "password" ? "password" : entry.method);
      if (answer.outcome === "changed") {
        abandon();
        present();
        return "stale";
      }
      if (answer.outcome !== "confirmed") {
        if (queue.has(id)) return answer.outcome;
        present();
        return "stale";
      }
      proof = answer.proof;
    } else {
      attempt?.abort();
      attempt = null;
    }
    entry.sending = true;
    const status = await Promise.resolve()
      .then(() => sendDecision(id, approving ? "approve" : "deny", proof))
      .catch(() => 0);
    if (!SETTLED_STATUSES.has(status)) {
      entry.sending = false;
      if (status === 403 || status === 429) return "refused";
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
    pause: () => {
      paused = true;
      abandon();
      view.hide();
    },
    resume: () => {
      paused = false;
      return present();
    },
    isShown: (id) => Boolean(current) && current.item.id === id,
    count: () => queue.count(),
    waiting: () => queue.waiting(),
    stop: () => {
      stopped = true;
      abandon();
      view.hide();
    },
  };
};
