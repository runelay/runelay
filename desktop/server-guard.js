export const createServerGuard =
  ({ fromMainWindow, fromLocalUi, gate, busy, cooldown }) =>
  (handler) =>
  (event, ...args) => {
    if (!fromMainWindow(event)) throw new Error("forbidden");
    if (fromLocalUi(event)) return handler({ local: true, cancel: () => {} }, ...args);
    return gate.run((cancel) => handler({ local: false, cancel }, ...args), { busy, cooldown });
  };
