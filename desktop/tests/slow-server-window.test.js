import { afterAll, expect, jest, mock, spyOn, test } from "bun:test";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const userData = mkdtempSync(join(tmpdir(), "runelay-slow-server-"));
const home = "http://127.0.0.1:1";

const windows = [];
const dialogs = [];
const handlers = new Map();

class BrowserWindow extends EventEmitter {
  static getAllWindows = () => windows;
  shows = 0;
  stops = 0;
  loads = [];
  webContents = Object.assign(new EventEmitter(), {
    setWindowOpenHandler: () => {},
    isLoadingMainFrame: () => true,
    stop: () => {
      this.stops += 1;
      this.finish();
    },
  });
  constructor({ backgroundColor }) {
    super();
    this.background = backgroundColor;
    windows.push(this);
  }
  setBackgroundColor = (color) => {
    this.background = color;
  };
  isDestroyed = () => false;
  isVisible = () => this.shows > 0;
  show = () => {
    this.shows += 1;
  };
  loadURL = (url) => {
    this.loads.push(url);
    return new Promise((resolve) => {
      this.finish = resolve;
    });
  };
  loadFile = () => {};
  setOpacity = () => {};
  destroy = () => {};
}

class Tray extends EventEmitter {
  setToolTip = () => {};
  setContextMenu = () => {};
}

const nativeTheme = Object.assign(new EventEmitter(), { shouldUseDarkColors: true });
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
  whenReady: () => Promise.resolve(),
  focus: () => {},
  quit: () => {},
});

mock.module("electron-updater", () => ({ default: {} }));
mock.module("electron", () => ({
  app,
  BrowserWindow,
  Tray,
  clipboard: {},
  dialog: {
    showMessageBox: (_window, options) => {
      dialogs.push(options);
      return new Promise(() => {});
    },
  },
  ipcMain: {
    handle: (channel, handler) => handlers.set(channel, handler),
    on: (channel, handler) => handlers.set(channel, handler),
    removeHandler: () => {},
  },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
  Notification: { isSupported: () => false },
  nativeImage: { createFromPath: () => image },
  nativeTheme,
  powerMonitor: new EventEmitter(),
  safeStorage: { isEncryptionAvailable: () => false },
  screen: {},
  session: {
    defaultSession: {
      cookies: Object.assign(new EventEmitter(), { get: async () => [] }),
      setPermissionRequestHandler: () => {},
      setPermissionCheckHandler: () => {},
      setDevicePermissionHandler: () => {},
    },
  },
  shell: {},
  systemPreferences: {},
}));

afterAll(() => {
  jest.useRealTimers();
  mock.restore();
  rmSync(userData, { recursive: true, force: true });
});

const flush = async () => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
};

const advance = async (ms) => {
  jest.advanceTimersByTime(ms);
  await flush();
};

test("a slow server shows the window once after a second, never after closing or during setup", async () => {
  jest.useFakeTimers();
  spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, text: async () => "ok" });
  await import("../main.js");
  await flush();
  const [chooser] = windows;
  const event = { sender: chooser.webContents, senderFrame: { url: "file:///chooser", parent: null } };
  const chosen = handlers.get("chooser:choose")(event, { mode: "remote", url: home });
  await flush();
  const [, setup] = windows;
  await advance(1_000);
  expect(setup.shows).toBe(0);
  setup.emit("ready-to-show");
  expect((await chosen).error).toBeNull();
  expect(setup.shows).toBe(0);
  setup.finish();
  await flush();
  await advance(4_000);
  expect(setup.shows).toBe(1);
  setup.emit("closed");

  app.emit("activate");
  const slow = windows[2];
  expect(slow.loads).toEqual([home]);
  await advance(999);
  expect(slow.shows).toBe(0);
  await advance(1);
  expect(slow.shows).toBe(1);
  slow.emit("ready-to-show");
  await advance(60_000);
  expect(slow.shows).toBe(1);
  slow.emit("closed");

  app.emit("activate");
  const closed = windows[3];
  await advance(500);
  closed.emit("closed");
  app.emit("activate");
  await advance(999);
  expect(closed.shows).toBe(0);
  expect(windows[4].shows).toBe(0);
});

test("a server that never answers is retried and ends in the usual dialog", async () => {
  windows.at(-1).webContents.emit("did-navigate", {}, home, 200);
  windows.at(-1).emit("closed");
  app.emit("activate");
  const hung = windows.at(-1);
  await advance(30_000);
  expect(hung.stops).toBe(1);
  for (const [index, delay] of [1_000, 2_000, 4_000, 8_000].entries()) {
    expect(hung.loads).toHaveLength(index + 1);
    expect(dialogs).toHaveLength(0);
    await advance(delay);
    expect(hung.loads).toHaveLength(index + 2);
    await advance(30_000);
  }
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0].message).toBe("Couldn't reach the server");
});

test("a page that starts loading within the limit is left alone", async () => {
  windows.at(-1).emit("closed");
  app.emit("activate");
  const slow = windows.at(-1);
  await advance(29_999);
  slow.webContents.emit("did-navigate", {}, home, 200);
  await advance(60_000);
  expect(slow.stops).toBe(0);
  expect(slow.loads).toEqual([home]);
});

test("the window opens in the theme saved in the panel, and in the system one without a choice", () => {
  const reopen = () => {
    windows.at(-1).emit("closed");
    app.emit("activate");
    return windows.at(-1);
  };
  const report = (theme, url = home) => {
    const { webContents } = windows.at(-1);
    handlers.get("runelay:panel-theme")({ sender: webContents, senderFrame: { url, parent: null } }, theme);
  };
  expect(reopen().background).toBe("#0c0d0f");
  report("light", "https://other.example");
  expect(windows.at(-1).background).toBe("#0c0d0f");
  report("light");
  expect(windows.at(-1).background).toBe("#fdfdfd");
  expect(reopen().background).toBe("#fdfdfd");
  nativeTheme.shouldUseDarkColors = false;
  report("dark");
  expect(reopen().background).toBe("#0c0d0f");
  report(null);
  expect(reopen().background).toBe("#fdfdfd");
});
