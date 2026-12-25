import { expect, test } from "bun:test";
import {
  backoff,
  createSecretWatcher,
  EXPIRY_MIN_MS,
  PING_MS,
  POLL_MS,
  PONG_MS,
  RETRY_MAX_MS,
  SIGNED_OUT_RETRY_MS,
  sessionCookie,
  streamUrl,
  UNSUPPORTED_RETRY_MS,
} from "../secret-watcher.js";

const flush = () => Bun.sleep(0);

class FakeSocket {
  constructor(url, headers) {
    Object.assign(this, { url, headers, sent: [], closed: false, listeners: {} });
  }
  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }
  emit(type, event = {}) {
    this.listeners[type](event);
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
  }
}

const setup = ({ status = 200, items = [], cookie = "session_token=a" } = {}) => {
  const world = { status, items, cookie, loads: 0, lists: [], sockets: [], timers: new Map(), clock: 0, nextId: 1 };
  const watcher = createSecretWatcher({
    origin: () => "https://acme.example.com",
    readCookie: async () => world.cookie,
    loadRequests: async () => {
      world.loads += 1;
      return { status: world.status, data: world.status === 200 ? { items: world.items } : null };
    },
    onRequests: (list) => world.lists.push(list),
    openSocket: (url, headers) => {
      const socket = new FakeSocket(url, headers);
      world.sockets.push(socket);
      return socket;
    },
    random: () => 1,
    now: () => world.clock,
    setTimer: (task, delay) => {
      const id = world.nextId++;
      world.timers.set(id, { task, at: world.clock + delay });
      return id;
    },
    clearTimer: (id) => world.timers.delete(id),
  });
  const advance = async (ms) => {
    const end = world.clock + ms;
    for (;;) {
      const due = [...world.timers].filter(([, { at }]) => at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      world.clock = due[1].at;
      world.timers.delete(due[0]);
      due[1].task();
      await flush();
    }
    world.clock = end;
    await flush();
  };
  const start = async () => {
    await watcher.start();
    await flush();
  };
  const goLive = async () => {
    await start();
    world.sockets.at(-1).emit("open");
    await advance(0);
    world.sockets.at(-1).emit("message", { data: "pong" });
  };
  return { world, watcher, advance, start, goLive };
};

test("the stream address follows the server scheme", () => {
  expect(streamUrl("https://acme.example.com")).toBe("wss://acme.example.com/v1/secrets/requests/stream");
  expect(streamUrl("http://127.0.0.1:4312")).toBe("ws://127.0.0.1:4312/v1/secrets/requests/stream");
});

test("only the session cookie is sent", () => {
  expect(
    sessionCookie([
      { name: "__Host-runelay.session_token", value: "a" },
      { name: "better-auth.session_data", value: "b" },
      { name: "analytics", value: "c" },
    ]),
  ).toBe("__Host-runelay.session_token=a");
  expect(sessionCookie([{ name: "analytics", value: "c" }])).toBe(null);
});

test("backoff grows, stays capped and has jitter", () => {
  expect(backoff(0, () => 1)).toBe(1_000);
  expect(backoff(3, () => 1)).toBe(8_000);
  expect(backoff(3, () => 0)).toBe(4_000);
  expect(backoff(500, () => 1)).toBe(RETRY_MAX_MS);
});

test("connects with the cookie and origin, and loads again on open and on changed", async () => {
  const { world, watcher, goLive } = setup();
  await goLive();
  expect(world.sockets[0].headers).toEqual({ cookie: "session_token=a", origin: "https://acme.example.com" });
  expect(world.sockets[0].sent).toEqual(["ping"]);
  expect(watcher.state()).toBe("live");
  expect(world.loads).toBe(2);
  world.sockets[0].emit("message", { data: "changed" });
  await flush();
  expect(world.loads).toBe(3);
  world.sockets[0].emit("message", { data: "something else" });
  await flush();
  expect(world.loads).toBe(3);
});

test("without a session it waits for the sign-in", async () => {
  const { world, watcher, start } = setup({ cookie: null });
  await start();
  expect(watcher.state()).toBe("signed_out");
  expect([world.loads, world.sockets.length, world.timers.size]).toEqual([0, 0, 0]);
  world.cookie = "session_token=b";
  await watcher.sessionChanged();
  expect(world.sockets.length).toBe(1);
});

test("signing out closes the socket and clears the list", async () => {
  const { world, watcher, goLive } = setup();
  await goLive();
  world.cookie = null;
  await watcher.sessionChanged();
  expect(world.sockets[0].closed).toBe(true);
  expect(world.lists.at(-1)).toEqual([]);
  expect(watcher.state()).toBe("signed_out");
});

test("the same session cookie does not reopen the socket", async () => {
  const { world, watcher, goLive } = setup();
  await goLive();
  await watcher.sessionChanged();
  expect(world.sockets.length).toBe(1);
});

test("an older server is left alone for a long time", async () => {
  const { world, watcher, start, advance } = setup({ status: 404 });
  await start();
  expect(watcher.state()).toBe("unsupported");
  await advance(UNSUPPORTED_RETRY_MS - 1);
  expect([world.loads, world.sockets.length]).toEqual([1, 0]);
  await advance(1);
  expect(world.loads).toBe(2);
});

test("an expired session retries slowly", async () => {
  const { world, watcher, start, advance } = setup({ status: 401 });
  await start();
  expect(watcher.state()).toBe("signed_out");
  await advance(SIGNED_OUT_RETRY_MS - 1);
  expect(world.loads).toBe(1);
});

test("a silent socket is replaced after a missed pong", async () => {
  const { world, watcher, goLive, advance } = setup();
  await goLive();
  await advance(PING_MS);
  expect(world.sockets[0].sent).toEqual(["ping", "ping"]);
  await advance(PONG_MS);
  expect(world.sockets[0].closed).toBe(true);
  expect(watcher.state()).toBe("retrying");
  await advance(1_000);
  expect(world.sockets.length).toBe(2);
});

test("a blocked upgrade falls back to polling and later tries the socket again", async () => {
  const { world, watcher, start, advance } = setup();
  await start();
  for (const wait of [1_000, 2_000, 0]) {
    world.sockets.at(-1).emit("close");
    await advance(wait);
  }
  expect(watcher.state()).toBe("polling");
  expect(world.sockets.length).toBe(3);
  const before = world.loads;
  await advance(POLL_MS * 2);
  expect(world.loads).toBe(before + 2);
  await advance(POLL_MS * 20);
  expect(world.sockets.length).toBe(4);
});

test("waking up opens a new socket right away", async () => {
  const { world, watcher, goLive } = setup();
  await goLive();
  await watcher.wake();
  expect(world.sockets[0].closed).toBe(true);
  expect(world.sockets.length).toBe(2);
});

test("stopping leaves no timer, and waking up afterwards does nothing", async () => {
  const { world, watcher, goLive } = setup();
  await goLive();
  watcher.stop();
  await watcher.wake();
  expect([world.timers.size, world.sockets.length, world.sockets[0].closed]).toEqual([0, 1, true]);
});

test("the list is loaded again when a request expires", async () => {
  const { world, goLive, advance } = setup({ items: [{ expiresAt: new Date(8_000).toISOString() }] });
  await goLive();
  const before = world.loads;
  world.items = [];
  await advance(EXPIRY_MIN_MS);
  expect(world.loads).toBe(before);
  await advance(4_000);
  expect(world.loads).toBe(before + 1);
  expect(world.lists.at(-1)).toEqual([]);
});
