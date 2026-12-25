export const PING_MS = 30_000;
export const PONG_MS = 10_000;
export const HANDSHAKE_MS = 10_000;
export const POLL_MS = 15_000;
export const POLLS_BEFORE_SOCKET = 20;
export const SOCKET_FAILURES_BEFORE_POLLING = 3;
export const RETRY_BASE_MS = 1_000;
export const RETRY_MAX_MS = 60_000;
export const SIGNED_OUT_RETRY_MS = 5 * 60_000;
export const UNSUPPORTED_RETRY_MS = 60 * 60_000;
export const EXPIRY_MIN_MS = 5_000;
export const EXPIRY_MAX_MS = 15 * 60_000;
const STREAM_PATH = "/v1/secrets/requests/stream";
const SESSION_COOKIE = /(?:^|\.)session_token$/;

export const streamUrl = (origin) => `${origin.replace(/^http/, "ws")}${STREAM_PATH}`;

export const sessionCookie = (cookies) => {
  const pairs = cookies.filter(({ name }) => SESSION_COOKIE.test(name)).map(({ name, value }) => `${name}=${value}`);
  return pairs.length ? pairs.join("; ") : null;
};

export const backoff = (attempt, random = Math.random) =>
  Math.round(Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(attempt, 10)) * (0.5 + random() * 0.5));

const nextExpiry = (items, now) => {
  const times = items.map((item) => Date.parse(item?.expiresAt)).filter(Number.isFinite);
  if (!times.length) return null;
  return Math.min(Math.max(Math.min(...times) - now + 500, EXPIRY_MIN_MS), EXPIRY_MAX_MS);
};

export const createSecretWatcher = ({
  origin,
  readCookie,
  loadRequests,
  onRequests,
  openSocket = (url, headers) => new WebSocket(url, { headers }),
  random = Math.random,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) => {
  let state = "stopped";
  let link = null;
  let cookie = null;
  let attempt = 0;
  let socketFailures = 0;

  const closeSocket = (target) => {
    clearTimer(target.beat);
    const { socket } = target;
    target.socket = null;
    if (!socket) return;
    try {
      socket.close();
    } catch {}
  };

  const release = () => {
    const previous = link;
    link = null;
    if (!previous) return;
    clearTimer(previous.timer);
    clearTimer(previous.expiry);
    closeSocket(previous);
  };

  const schedule = (own, task, delay) => {
    clearTimer(own.timer);
    own.timer = setTimer(() => {
      if (link === own) task();
    }, delay);
  };

  const pause = (own, next, delay) => {
    closeSocket(own);
    clearTimer(own.expiry);
    state = next;
    schedule(own, connect, delay);
  };

  const retry = (own) => {
    pause(own, "retrying", backoff(attempt, random));
    attempt += 1;
  };

  const load = async (own) => {
    const { status, data } = await loadRequests();
    if (link !== own) return false;
    if (status === 200 && Array.isArray(data?.items)) {
      clearTimer(own.expiry);
      const delay = nextExpiry(data.items, now());
      if (delay !== null) own.expiry = setTimer(() => refresh(own), delay);
      onRequests(data.items);
      return link === own;
    }
    if (status === 401) {
      pause(own, "signed_out", SIGNED_OUT_RETRY_MS);
      onRequests([]);
    } else if (status === 404) {
      pause(own, "unsupported", UNSUPPORTED_RETRY_MS);
      onRequests([]);
    } else {
      retry(own);
    }
    return false;
  };

  const refresh = (own) => {
    if (link !== own) return Promise.resolve(false);
    if (own.loading) {
      own.again = true;
      return own.loading;
    }
    const run = async () => {
      let loaded = false;
      do {
        own.again = false;
        loaded = await load(own);
      } while (loaded && own.again);
      return loaded;
    };
    own.loading = run().finally(() => {
      own.loading = null;
    });
    return own.loading;
  };

  const poll = async (own, remaining) => {
    if (remaining <= 0) return connect();
    if (!(await refresh(own))) return;
    schedule(own, () => poll(own, remaining - 1), POLL_MS);
  };

  const startPolling = (own) => {
    state = "polling";
    schedule(own, () => poll(own, POLLS_BEFORE_SOCKET), POLL_MS);
  };

  const dropped = (own, socket) => {
    if (link !== own || own.socket !== socket) return;
    closeSocket(own);
    if (!own.confirmed) socketFailures += 1;
    if (socketFailures >= SOCKET_FAILURES_BEFORE_POLLING) return startPolling(own);
    retry(own);
  };

  const beat = (own, socket, delay) => {
    clearTimer(own.beat);
    own.beat = setTimer(() => {
      if (own.socket !== socket) return;
      own.beat = setTimer(() => dropped(own, socket), PONG_MS);
      try {
        socket.send("ping");
      } catch {
        dropped(own, socket);
      }
    }, delay);
  };

  const listen = (own) => {
    let socket;
    try {
      socket = openSocket(streamUrl(origin()), { cookie, origin: origin() });
    } catch {
      return dropped(own, null);
    }
    own.socket = socket;
    own.beat = setTimer(() => dropped(own, socket), HANDSHAKE_MS);
    socket.addEventListener("open", () => {
      if (own.socket !== socket) return;
      state = "live";
      beat(own, socket, 0);
      refresh(own);
    });
    socket.addEventListener("message", ({ data }) => {
      if (own.socket !== socket) return;
      own.confirmed = true;
      attempt = 0;
      socketFailures = 0;
      beat(own, socket, PING_MS);
      if (data === "changed") refresh(own);
    });
    socket.addEventListener("error", () => dropped(own, socket));
    socket.addEventListener("close", () => dropped(own, socket));
  };

  const connect = async () => {
    release();
    const own = { socket: null, timer: null, beat: null, expiry: null, loading: null, again: false, confirmed: false };
    link = own;
    state = "connecting";
    const found = await readCookie(origin()).catch(() => null);
    if (link !== own) return;
    cookie = found;
    if (!cookie) {
      state = "signed_out";
      return onRequests([]);
    }
    if ((await refresh(own)) && link === own) listen(own);
  };

  const restart = () => {
    attempt = 0;
    socketFailures = 0;
    return connect();
  };

  return {
    start: restart,
    stop: () => {
      release();
      state = "stopped";
      cookie = null;
    },
    wake: () => (state === "stopped" ? undefined : restart()),
    sessionChanged: async () => {
      if (state === "stopped") return;
      const found = await readCookie(origin()).catch(() => null);
      if (state !== "stopped" && found !== cookie) await restart();
    },
    state: () => state,
  };
};
