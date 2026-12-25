import { expect, mock, test } from "bun:test";
import { EventEmitter } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { TEST_USER_DATA: userData, TEST_NEEDS_SETUP: needsSetup, TEST_SERVER: server } = process.env;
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
  });
  constructor() {
    super();
    windows.push(this);
  }
  isDestroyed = () => false;
  isVisible = () => true;
  getBounds = () => this.bounds;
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
  };
}

class Tray extends EventEmitter {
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
      fetch: async (url) => Response.json({ data: url.endsWith("/v1/secrets/requests") ? { items: [REQUEST] } : null }),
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

test("opening a request after a hidden start", async () => {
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
