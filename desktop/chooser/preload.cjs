const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("runelayChooser", {
  context: () => ipcRenderer.invoke("chooser:context"),
  choose: (input) => ipcRenderer.invoke("chooser:choose", input),
  cancel: () => ipcRenderer.invoke("chooser:cancel"),
  done: () => ipcRenderer.invoke("chooser:done"),
});
