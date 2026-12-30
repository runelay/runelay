import { expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { APPROVAL_MAX_HEIGHT, APPROVAL_MIN_HEIGHT, approvalBounds, approvalHeight, createApprovalWindow, readMark } from "../approval-window.js";

const ID = "11111111-1111-4111-8111-111111111111";

const setup = ({ platform = "darwin", workArea = { x: 100, y: 50, width: 1000, height: 800 } } = {}) => {
  const windows = [];
  class FakeWindow extends EventEmitter {
    constructor(options) {
      super();
      Object.assign(this, { options, log: [], sent: [], destroyed: false });
      this.webContents = Object.assign(new EventEmitter(), {
        setWindowOpenHandler: (handler) => {
          this.openHandler = handler;
        },
        isDestroyed: () => this.destroyed,
        send: (...message) => this.sent.push(message),
      });
      windows.push(this);
    }
    loadFile = async (page) => {
      this.page = page;
    };
    isDestroyed = () => this.destroyed;
    destroy = () => {
      this.destroyed = true;
      this.emit("closed");
    };
    setVisibleOnAllWorkspaces = () => {};
    setBackgroundColor = () => {};
    setResizable = () => {};
    setAlwaysOnTop = (on) => this.log.push(`top:${on}`);
    setBounds = (bounds) => {
      this.bounds = bounds;
    };
    getBounds = () => this.bounds;
    getNativeWindowHandle = () => Buffer.alloc(8);
    show = () => this.log.push("show");
    showInactive = () => this.log.push("showInactive");
    focus = () => this.log.push("focus");
    hide = () => this.log.push("hide");
  }
  let closed = 0;
  const view = createApprovalWindow({
    BrowserWindow: FakeWindow,
    screen: {
      getCursorScreenPoint: () => ({ x: 0, y: 0 }),
      getDisplayNearestPoint: () => ({ workArea }),
    },
    platform,
    webPreferences: { sandbox: true },
    page: "page.html",
    background: () => "#000000",
    onClosed: () => {
      closed += 1;
    },
  });
  return { view, windows, closed: () => closed };
};

test("the reported height is clamped and the window stays inside the display", () => {
  expect(approvalHeight(10)).toBe(APPROVAL_MIN_HEIGHT);
  expect(approvalHeight(9_999)).toBe(APPROVAL_MAX_HEIGHT);
  expect(approvalHeight("tall")).toBe(APPROVAL_MAX_HEIGHT);
  expect(approvalHeight(360.2)).toBe(361);
  expect(approvalBounds({ workArea: { x: 0, y: 0, width: 300, height: 200 } }, 400)).toEqual({ x: 0, y: 0, width: 300, height: 200 });
});

test("the window shows only after the page rendered that request, without taking the focus", async () => {
  const { view, windows } = setup();
  const shown = view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  const [window] = windows;
  expect(window.sent).toEqual([["approval:show", { id: ID }]]);
  view.rendered("other", 400);
  await Bun.sleep(0);
  expect(window.log).toEqual([]);
  view.rendered(ID, 400);
  expect(await shown).toBe(true);
  expect(window.log).toEqual(["showInactive"]);
  expect(window.bounds.height).toBe(400);
  expect(window.openHandler()).toEqual({ action: "deny" });
});

test("a taller page grows the window in place, only for the request on screen", async () => {
  const { view, windows } = setup();
  const mark = { x: 340, y: 300, size: 36 };
  const shown = view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  expect(view.touchSpot()).toBe(null);
  view.rendered(ID, 360, mark);
  await shown;
  const { x, y, width } = windows[0].bounds;
  expect(view.touchSpot()).toMatchObject(mark);
  view.rendered("other", 500, { ...mark, y: 10 });
  expect(windows[0].bounds.height).toBe(360);
  view.rendered(ID, 380, { ...mark, y: 320 });
  expect(windows[0].bounds).toEqual({ x, y, width, height: 380 });
  expect(view.touchSpot().y).toBe(320);
  view.takeKey();
  expect(windows[0].log).toEqual(["showInactive", "focus"]);
  view.hide();
  view.takeKey();
  expect(windows[0].log).toEqual(["showInactive", "focus", "hide"]);
  expect(view.touchSpot()).toBe(null);
  view.rendered(ID, 500, mark);
  expect(windows[0].bounds.height).toBe(380);
});

test("a finger position outside the window is refused", () => {
  expect(readMark({ x: 340, y: 300, size: 36 })).toEqual({ x: 340, y: 300, size: 36 });
  for (const mark of [null, {}, { x: "1", y: 1, size: 36 }, { x: -1, y: 0, size: 36 }, { x: 390, y: 0, size: 36 }, { x: 0, y: 0, size: 900 }]) {
    expect(readMark(mark)).toBe(null);
  }
});

test("hiding while the page renders keeps the window closed", async () => {
  const { view, windows } = setup();
  const shown = view.show({ id: ID }, { focus: true });
  await Bun.sleep(0);
  view.hide();
  view.rendered(ID, 400);
  expect(await shown).toBe(false);
  expect(windows[0].log).toEqual(["hide"]);
});

test("closing the window reports it and the next request opens a new one", async () => {
  const { view, windows, closed } = setup();
  const shown = view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  windows[0].destroy();
  expect([await shown, closed(), view.current()]).toEqual([false, 1, null]);
  view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  expect(windows.length).toBe(2);
  view.close();
  expect(closed()).toBe(1);
});

test("the window steps aside for the system prompt outside macOS", async () => {
  for (const [platform, log] of [
    ["win32", ["top:false", "top:true"]],
    ["darwin", []],
  ]) {
    const { view, windows } = setup({ platform });
    view.show({ id: ID }, { focus: false });
    await Bun.sleep(0);
    view.yieldTop(true);
    view.yieldTop(false);
    expect(windows[0].log).toEqual(log);
    view.close();
  }
});

test("a page taller than the window keeps the finger over the pinned actions", async () => {
  const { view, windows } = setup();
  const shown = view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  view.rendered(ID, 900, { x: 340, y: 840, size: 36 });
  await shown;
  expect(windows[0].bounds.height).toBe(APPROVAL_MAX_HEIGHT);
  expect(view.touchSpot()).toMatchObject({ x: 340, y: 840 - (900 - APPROVAL_MAX_HEIGHT), size: 36 });
  view.rendered(ID, 400, { x: 340, y: 340, size: 36 });
  expect(view.touchSpot().y).toBe(340);
});

test("a page that grows never leaves a short display", async () => {
  const workArea = { x: 0, y: 30, width: 1000, height: 500 };
  const { view, windows } = setup({ workArea });
  const shown = view.show({ id: ID }, { focus: false });
  await Bun.sleep(0);
  view.rendered(ID, 300, { x: 340, y: 240, size: 36 });
  await shown;
  for (const height of [450, 900]) {
    view.rendered(ID, height, { x: 340, y: height - 60, size: 36 });
    const { bounds } = windows[0];
    expect(bounds.height).toBe(Math.min(height, workArea.height));
    expect(bounds.y).toBeGreaterThanOrEqual(workArea.y);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(workArea.y + workArea.height);
    expect(view.touchSpot().y).toBe(bounds.height - 60);
  }
});
