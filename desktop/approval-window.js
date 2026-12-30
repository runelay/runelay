export const APPROVAL_WIDTH = 400;
export const APPROVAL_MIN_HEIGHT = 200;
export const APPROVAL_MAX_HEIGHT = 640;
const RENDER_TIMEOUT_MS = 5_000;

export const approvalHeight = (height) =>
  Number.isFinite(height) ? Math.min(Math.max(Math.ceil(height), APPROVAL_MIN_HEIGHT), APPROVAL_MAX_HEIGHT) : APPROVAL_MAX_HEIGHT;

export const readMark = (mark) => {
  const { x, y, size } = mark ?? {};
  if (![x, y, size].every(Number.isFinite) || size < 16 || size > 64) return null;
  return x < 0 || y < 0 || x + size > APPROVAL_WIDTH || y + size > APPROVAL_MAX_HEIGHT ? null : { x, y, size };
};

export const approvalBounds = ({ workArea }, wanted) => {
  const width = Math.min(APPROVAL_WIDTH, workArea.width);
  const height = Math.min(wanted, workArea.height);
  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 3),
    width,
    height,
  };
};

export const createApprovalWindow = ({ BrowserWindow, screen, platform, webPreferences, page, background, onClosed }) => {
  let window = null;
  let loading = null;
  let rendering = null;
  let turn = 0;
  let shownId = null;
  let mark = null;
  let contentHeight = 0;

  const resize = (target, bounds) => {
    target.setBounds(bounds);
    if (target.getBounds().height === bounds.height) return;
    target.setResizable(true);
    target.setBounds(bounds);
    target.setResizable(false);
  };

  const grow = (target, wanted) => {
    const bounds = target.getBounds();
    const { workArea } = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
    const height = Math.min(wanted, workArea.height);
    if (bounds.height === height) return;
    resize(target, { ...bounds, y: Math.min(bounds.y, workArea.y + workArea.height - height), height });
  };

  const shownMark = () =>
    mark && readMark({ ...mark, y: mark.y - Math.max(contentHeight - window.getBounds().height, 0) });

  const place = (target, height) =>
    resize(target, approvalBounds(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), height));

  const alive = () => Boolean(window) && !window.isDestroyed();

  const settleRender = (height) => {
    const waiting = rendering;
    rendering = null;
    if (!waiting) return;
    clearTimeout(waiting.timer);
    waiting.resolve(height);
  };

  const create = () => {
    const created = new BrowserWindow({
      width: APPROVAL_WIDTH,
      height: APPROVAL_MAX_HEIGHT,
      show: false,
      frame: false,
      ...(platform === "darwin" && { type: "panel" }),
      acceptFirstMouse: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      ...(platform === "darwin"
        ? { vibrancy: "popover", visualEffectState: "active" }
        : { backgroundColor: background() }),
      title: "runelay",
      webPreferences: { ...webPreferences, backgroundThrottling: false },
    });
    if (platform === "darwin") {
      created.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    }
    created.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    created.webContents.on("will-navigate", (event) => event.preventDefault());
    created.webContents.on("render-process-gone", () => {
      if (!created.isDestroyed()) created.destroy();
    });
    created.on("closed", () => {
      if (window !== created) return;
      window = null;
      loading = null;
      shownId = null;
      settleRender(null);
      onClosed();
    });
    window = created;
    loading = created.loadFile(page).catch((error) => {
      if (!created.isDestroyed()) created.destroy();
      throw error;
    });
    return loading;
  };

  return {
    current: () => (alive() ? window : null),
    show: async (payload, { focus }) => {
      settleRender(null);
      shownId = null;
      turn += 1;
      const own = turn;
      await (alive() ? loading : create());
      if (own !== turn || !alive()) return false;
      const target = window;
      const height = await new Promise((resolve) => {
        rendering = { id: payload.id, resolve, timer: setTimeout(() => settleRender(null), RENDER_TIMEOUT_MS) };
        target.webContents.send("approval:show", payload);
      });
      if (height === null || own !== turn || target.isDestroyed()) return false;
      if (platform !== "darwin") target.setBackgroundColor(background());
      place(target, height);
      if (focus) {
        target.show();
        target.focus();
      } else {
        target.showInactive();
      }
      shownId = payload.id;
      return true;
    },
    rendered: (id, height, spot) => {
      if (rendering?.id !== id && shownId !== id) return;
      mark = spot ?? null;
      contentHeight = height;
      if (rendering?.id === id) return settleRender(approvalHeight(height));
      grow(window, approvalHeight(height));
    },
    touchSpot: () => {
      const spot = alive() && shownId ? shownMark() : null;
      return spot && { handle: window.getNativeWindowHandle(), ...spot };
    },
    hide: () => {
      shownId = null;
      turn += 1;
      settleRender(null);
      if (!alive()) return;
      if (!window.webContents.isDestroyed()) window.webContents.send("approval:hide");
      window.hide();
    },
    focus: () => {
      if (!alive()) return;
      window.show();
      window.focus();
    },
    takeKey: () => {
      if (alive() && shownId) window.focus();
    },
    yieldTop: (yielding) => {
      if (alive() && platform !== "darwin") window.setAlwaysOnTop(!yielding);
    },
    handle: () => (alive() ? window.getNativeWindowHandle() : null),
    close: () => {
      const target = window;
      window = null;
      turn += 1;
      settleRender(null);
      if (target && !target.isDestroyed()) target.destroy();
    },
  };
};
