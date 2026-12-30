import { expect, mock, test } from "bun:test";
import { EventEmitter } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { TEST_USER_DATA: userData, TEST_NEEDS_SETUP: needsSetup, TEST_SERVER: server, TEST_UNNAMED: unnamed } = process.env;
const trusted = process.env.TEST_TRUSTED === "true";
const origin = "https://remote.example";
const touches = [];
const calls = [];
const REQUEST = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "pending",
  approval: "hour",
  apiKeyName: "Claude Code",
  secretName: "stripe & live",
  destination: "api.stripe.com.evil.example:8443",
  organizationName: "Acme",
  expiresAt: "2099-01-01T00:00:00.000Z",
};
const UNNAMED = [
  { ...REQUEST, secretName: null, createdAt: "2026-12-25T12:01:00.000Z" },
  { ...REQUEST, id: "22222222-2222-4222-8222-222222222222", secretName: "\u2800", createdAt: "2026-12-25T12:02:00.000Z" },
];
const REQUESTS = unnamed === "true" ? UNNAMED : [REQUEST];
const decisions = [];
const answer = (url) => {
  if (trusted) {
    if (url.endsWith("/v1/secrets/requests")) return { items: [{ ...REQUEST, vaultName: "Web", secretName: "stripe-live", destination: null }] };
    if (url.endsWith("/v1/protection")) return { enabledAt: "now", devices: [{ id: "mac" }] };
    if (url.endsWith("/v1/protection/challenges")) return {
      id: "challenge", action: "approve", origin, userId: "owner", nonce: "nonce",
      fields: [
        { name: "secret", value: "stripe-live" },
        { name: "vault", value: "Web" },
        { name: "key", value: REQUEST.apiKeyName },
        { name: "keyPrefix", value: "rnl_test" },
        { name: "mode", value: REQUEST.approval },
      ],
    };
  }
  if (url.endsWith("/v1/secrets/requests")) return { items: REQUESTS };
  return unnamed === "true" && url.endsWith("/v1/protection") ? { enabledAt: null, devices: [] } : null;
};

Object.defineProperty(process, "platform", { value: "linux" });
process.argv.push("--hidden");
writeFileSync(
  join(userData, "config.json"),
  JSON.stringify({
    active: server,
    servers: [
      { id: "local", name: "This computer", kind: "local" },
      { id: "remote", name: "Remote", kind: "remote", url: "https://remote.example" },
    ],
    syncSkills: false,
  }),
);

const windows = [];
const handlers = new Map();
const menus = [];
const trays = [];
const dialogs = [];

class BrowserWindow extends EventEmitter {
  static getAllWindows = () => windows;
  loads = [];
  sent = [];
  bounds = {};
  webContents = Object.assign(new EventEmitter(), {
    setWindowOpenHandler: () => {},
    isDestroyed: () => false,
    send: (...message) => this.sent.push(message),
    getURL: () => "",
    isLoadingMainFrame: () => Boolean(this.abort),
  });
  constructor() {
    super();
    windows.push(this);
  }
  isDestroyed = () => false;
  isVisible = () => true;
  isMinimized = () => false;
  getBounds = () => this.bounds;
  getNativeWindowHandle = () => Buffer.alloc(8);
  setBounds = (bounds) => {
    this.bounds = bounds;
  };
  setBackgroundColor = () => {};
  setAlwaysOnTop = () => {};
  show = () => {};
  showInactive = () => {};
  focus = () => {};
  hide = () => {};
  loadFile = async (page) => {
    this.page = page;
  };
  loadURL = async (url) => {
    this.loads.push(url);
    if (unnamed !== "true") return;
    this.abort?.(Object.assign(new Error("ERR_ABORTED"), { code: "ERR_ABORTED" }));
    await new Promise((resolve, reject) => {
      this.finish = resolve;
      this.abort = reject;
    });
  };
}

class Tray extends EventEmitter {
  constructor() {
    super();
    trays.push(this);
  }
  getBounds = () => ({ x: 0, y: 0, width: 22, height: 22 });
  setToolTip = () => {};
  setContextMenu = () => {};
}

const image = { resize: () => image };
const app = Object.assign(new EventEmitter(), {
  isPackaged: false,
  name: "runelay",
  getPath: () => userData,
  getAppPath: () => userData,
  getLocale: () => "en",
  getPreferredSystemLanguages: () => ["en"],
  getVersion: () => "0.0.0",
  getLoginItemSettings: () => ({}),
  setLoginItemSettings: () => {},
  setAsDefaultProtocolClient: () => true,
  requestSingleInstanceLock: () => true,
  setDesktopName: () => {},
  whenReady: () => Promise.resolve(),
  focus: () => {},
  quit: () => {},
});

const spawn = (command) => {
  const child = Object.assign(new EventEmitter(), { exitCode: null, stdout: new EventEmitter(), stderr: new EventEmitter(), kill: () => {} });
  child.stdout.pipe = child.stderr.pipe = () => {};
  if (!command.includes("runelay-server")) queueMicrotask(() => child.emit("close", 127));
  return child;
};

const childProcess = await import("node:child_process");
if (trusted) {
  writeFileSync(join(userData, "device-keys.json"), JSON.stringify({ keys: [{ origin, userId: "owner", deviceId: "mac", key: "dGVzdA==" }] }));
  mock.module("../../touch-view.js", () => ({
    loadTouchView: () => ({
      canSign: () => true,
      attach() {},
      detach() {},
      sign: async (_reason, _key, message) => {
        touches.push(message);
        return { outcome: "confirmed", signature: Buffer.from("proof") };
      },
    }),
  }));
}
mock.module("node:child_process", () => ({ ...childProcess, spawn }));
mock.module("electron-updater", () => ({ default: {} }));
mock.module("electron", () => ({
  app,
  BrowserWindow,
  Tray,
  clipboard: {},
  dialog: { showMessageBox: (...args) => new Promise((resolve) => dialogs.push({ options: args.at(-1), resolve })) },
  ipcMain: { handle: (channel, handler) => handlers.set(channel, handler), on: () => {}, removeHandler: () => {} },
  Menu: { buildFromTemplate: (items) => menus.push(items), setApplicationMenu: () => {} },
  Notification: { isSupported: () => false },
  nativeImage: { createFromPath: () => image },
  nativeTheme: new EventEmitter(),
  powerMonitor: new EventEmitter(),
  safeStorage: {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => "gnome_libsecret",
    encryptString: (value) => Buffer.from(value),
  },
  screen: {
    getCursorScreenPoint: () => ({ x: 0, y: 0 }),
    getDisplayNearestPoint: () => ({ workArea: { x: 0, y: 0, width: 1_000, height: 800 } }),
  },
  session: {
    defaultSession: {
      cookies: Object.assign(new EventEmitter(), { get: async () => [{ name: "session_token", value: "test" }] }),
      fetch: async (url, { method, body, cache } = {}) => {
        calls.push({ url, method, body: body && JSON.parse(body), cache });
        if (method === "POST") decisions.push(url);
        return Response.json({ data: answer(url) });
      },
      setPermissionRequestHandler: () => {},
      setPermissionCheckHandler: () => {},
      setDevicePermissionHandler: () => {},
    },
  },
  shell: {},
  systemPreferences: {},
}));
globalThis.fetch = async (url) => Response.json({ data: String(url).endsWith("/v1/setup") ? { needsSetup: needsSetup === "true" } : null });
globalThis.WebSocket = class extends EventTarget {
  send() {}
  close() {}
};

const until = async (ready) => {
  for (let turn = 0; turn < 400 && !ready(); turn += 1) await Bun.sleep(10);
  expect(Boolean(ready())).toBe(true);
};

test.skipIf(!trusted)("the name, agent and duration are visible before signing just this request", async () => {
  await import("../../main.js");
  await until(() => windows[0]?.sent.length);
  const [approval] = windows;
  const [, payload] = approval.sent[0];
  expect(payload).toMatchObject({ id: REQUEST.id, method: "device", agent: "Claude Code", secret: "stripe-live" });
  expect(payload.rows).toContainEqual({ label: "Duration", value: "Lasts 1 hour" });
  expect(payload.rows).toContainEqual({ label: "Vault", value: "Web" });
  expect(calls.find(({ url }) => url.endsWith("/v1/secrets/requests")).cache).toBe("no-store");
  expect(touches).toHaveLength(0);
  const event = { sender: approval.webContents, senderFrame: { url: "file:///approval", parent: null } };
  await handlers.get("approval:rendered")(event, REQUEST.id, 331, { x: 20, y: 250, size: 32 });
  await Bun.sleep(650);
  expect(await handlers.get("approval:decide")(event, REQUEST.id, "approve")).toBe("done");
  expect(touches).toHaveLength(1);
  expect(touches[0].includes(Buffer.from("stripe-live"))).toBe(true);
  expect(calls.filter(({ method }) => method === "POST").map(({ url, body }) => [url, body])).toEqual([
    [`${origin}/v1/protection/challenges`, { action: "approve", requestId: REQUEST.id }],
    [`${origin}/v1/secrets/requests/${REQUEST.id}/approve`, { challengeId: "challenge", signature: Buffer.from("proof").toString("base64") }],
  ]);
  expect(windows).toHaveLength(1);
});

test.skipIf(unnamed === "true" || trusted)("opening a request after a hidden start", async () => {
  await import("../../main.js");
  await until(() => windows[0]?.sent.length);
  await Bun.sleep(50);
  const [approval] = windows;
  expect(windows).toHaveLength(1);
  const [, payload] = approval.sent[0];
  expect(payload.sentence.map(({ text, name }) => text ?? name).join("")).toBe(
    "Allow Claude Code to send stripe & live to api.stripe.com.evil.example:8443",
  );
  expect(menus.flat().map(({ label }) => label)).toContain("Send \u2068stripe && live\u2069 to api.stripe.com.evil.example:8443…");
  const event = { sender: approval.webContents, senderFrame: { url: "file:///approval", parent: null } };
  await handlers.get("approval:rendered")(event, REQUEST.id, 331, null);
  await handlers.get("approval:open-panel")(event, REQUEST.id);
  expect(windows).toHaveLength(2);
  const [url] = windows[1].loads;
  const { pathname, searchParams } = new URL(url);
  expect(windows[1].loads).toHaveLength(1);
  if (needsSetup === "true") {
    expect([pathname, searchParams.get("mode"), Boolean(searchParams.get("token"))]).toEqual(["/login", "signup", true]);
  } else {
    expect(pathname).toBe(`/secrets/requests/${REQUEST.id}`);
  }
  const unlock = handlers.get("runelay:unlock-with-device");
  const enroll = handlers.get("runelay:enroll-device");
  const main = { sender: windows[1].webContents, senderFrame: { url, parent: null } };
  for (const other of [event, { ...main, senderFrame: { url: "https://evil.example/", parent: null } }, { ...main, senderFrame: { url, parent: {} } }]) {
    expect(() => unlock(other)).toThrow("forbidden");
    expect(() => enroll(other, "token")).toThrow("forbidden");
  }
  const setStartup = handlers.get("runelay:set-startup");
  const autostart = join(userData, ".config", "autostart");
  if (server === "remote") {
    const entry = join(autostart, "runelay.desktop");
    const accepted = setStartup(main, true);
    await until(() => dialogs.length);
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0].options).toMatchObject({ buttons: ["Cancel", "Open at login"], defaultId: 0, cancelId: 0 });
    expect(dialogs[0].options.message).toContain("remote.example");
    expect(await setStartup(main, true)).toMatchObject({ error: expect.any(String), openAtLogin: false });
    expect(dialogs).toHaveLength(1);
    expect(existsSync(entry)).toBe(false);
    dialogs[0].resolve({ response: 1 });
    expect(await accepted).toEqual({ error: null, openAtLogin: true });
    expect(existsSync(entry)).toBe(true);
    expect(await setStartup(main, false)).toEqual({ error: null, openAtLogin: false });
    expect(dialogs).toHaveLength(1);
    expect(existsSync(entry)).toBe(false);
    const refused = setStartup(main, true);
    await until(() => dialogs.length === 2);
    dialogs[1].resolve({ response: 0 });
    expect(await refused).toMatchObject({ error: "Cancelado.", openAtLogin: false });
    expect(await setStartup(main, true)).toMatchObject({ error: expect.any(String), openAtLogin: false });
    expect(dialogs).toHaveLength(2);
    expect(existsSync(entry)).toBe(false);
  } else {
    expect(await setStartup(main, true)).toEqual({ error: null, openAtLogin: true });
    expect(await setStartup(main, false)).toEqual({ error: null, openAtLogin: false });
    expect(dialogs).toHaveLength(0);
  }
  expect(await setStartup(main, "yes")).toMatchObject({ error: expect.any(String), openAtLogin: false });
  expect(() => setStartup(event, true)).toThrow("forbidden");
  expect(await unlock(main)).toMatchObject({ code: "unsupported", retryAfterMs: null });
  expect((await enroll(main, "token")).code).toBe("unsupported");
  expect((await enroll(main, { token: "x" })).code).toBe("needsUnlock");
});

const openFromTray = async (target) => {
  if (!windows[2]) trays[0].emit("click", {});
  await until(() => windows[2]);
  return handlers.get("tray:open")({ sender: windows[2].webContents, senderFrame: { url: "file:///tray", parent: null } }, target);
};

test.skipIf(unnamed !== "true" || needsSetup !== "true")("nothing replaces the first-run setup while it loads", async () => {
  await import("../../main.js");
  await until(() => windows[0]?.sent.length);
  const [approval] = windows;
  const event = { sender: approval.webContents, senderFrame: { url: "file:///approval", parent: null } };
  const shown = () => approval.sent.filter(([channel]) => channel === "approval:show").length;
  await handlers.get("approval:rendered")(event, UNNAMED[0].id, 331, null);
  const opening = handlers.get("approval:open-panel")(event, UNNAMED[0].id);
  await until(() => shown() === 2);
  const { loads, webContents } = windows[1];
  const [setup] = loads;
  expect(setup).toMatch(/\/login\?mode=signup&token=.+/);
  for (const url of ["", setup]) {
    webContents.getURL = () => url;
    for (const target of ["settings", "connectors", "activity"]) expect(await openFromTray(target)).toEqual({ error: null });
    expect(loads).toEqual([setup]);
  }
  await handlers.get("approval:rendered")(event, UNNAMED[1].id, 331, null);
  await handlers.get("approval:open-panel")(event, UNNAMED[1].id);
  expect(loads).toEqual([setup]);
  windows[1].finish();
  await opening;
  openFromTray("settings");
  await until(() => loads.length === 2);
  expect(new URL(loads[1]).pathname).toBe("/settings");
});

test.skipIf(unnamed !== "true" || needsSetup === "true")("each request without a name opens its own page on the active server", async () => {
  await import("../../main.js");
  await until(() => windows[0]?.sent.length);
  const [approval] = windows;
  const event = { sender: approval.webContents, senderFrame: { url: "file:///approval", parent: null } };
  const opening = [];
  const shown = () => approval.sent.filter(([channel]) => channel === "approval:show").map(([, payload]) => payload);
  for (const [index, { id }] of UNNAMED.entries()) {
    await until(() => shown().length > index);
    const payload = shown()[index];
    expect(payload).toMatchObject({ id, method: "panel", secret: "Unnamed secret" });
    expect(payload.labels.authorize.panel).toEqual([{ text: "See which secret it is" }]);
    expect(payload.hints.panel).toStartWith("The secret's name isn't available here.");
    expect(payload.sentence.at(-1)).toEqual({ name: REQUEST.destination });
    await handlers.get("approval:rendered")(event, id, 331, null);
    await Bun.sleep(650);
    expect(await handlers.get("approval:decide")(event, id, "approve")).toBe("invalid");
    opening.push(handlers.get("approval:open-panel")(event, id));
    await until(() => windows[1]?.loads.length > index);
    const { origin, pathname } = new URL(windows[1].loads.at(-1));
    expect(pathname).toBe(`/secrets/requests/${id}`);
    if (server === "remote") expect(origin).toBe("https://remote.example");
    else expect(new URL(origin).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    if (index === 0) {
      await openFromTray("settings");
      expect(windows[1].loads).toHaveLength(1);
    }
    if (server === "remote") windows[1].webContents.getURL = () => `https://remote.example/secrets/requests/${UNNAMED[1].id}`;
  }
  expect(windows[1].loads).toHaveLength(2);
  await opening[0];
  expect(decisions).toEqual([]);
});
