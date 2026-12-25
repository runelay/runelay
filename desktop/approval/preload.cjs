const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("runelayApproval", {
  rendered: (id, height, mark) => ipcRenderer.invoke("approval:rendered", id, height, mark),
  decide: (id, decision) => ipcRenderer.invoke("approval:decide", id, decision),
  later: (id) => ipcRenderer.invoke("approval:later", id),
  openPanel: (id) => ipcRenderer.invoke("approval:open-panel", id),
  onShow: (listener) => ipcRenderer.on("approval:show", (_event, payload) => listener(payload)),
  onHide: (listener) => ipcRenderer.on("approval:hide", () => listener()),
});
