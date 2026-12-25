import { expect, mock, test } from "bun:test";
import { EventEmitter } from "node:events";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const { TEST_USER_DATA: userData, TEST_NEEDS_SETUP: needsSetup } = process.env;
const REQUEST = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "pending",
  approval: "hour",
  apiKeyName: "Claude Code",
  secretName: "stripe-live",
  organizationName: "Acme",
  expiresAt: "2099-01-01T00:00:00.000Z",
};

Object.defineProperty(process, "platform", { value: "linux" });
process.argv.push("--hidden");
writeFileSync(
  join(userData, "config.json"),
  JSON.stringify({ active: "local", servers: [{ id: "local", name: "This computer", kind: "local" }], syncSkills: false }),
);

const windows = [];
const handlers = new Map();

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
  dialog: {},
  ipcMain: { handle: (channel, handler) => handlers.set(channel, handler), on: () => {}, removeHandler: () => {} },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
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
});
