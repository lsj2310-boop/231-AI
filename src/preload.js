const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('ai231', {
  invoke: (ch, ...args) => ipcRenderer.invoke(ch, ...args),
  send: (ch, ...args) => ipcRenderer.send(ch, ...args),
  on: (ch, fn) => ipcRenderer.on(ch, (e, ...args) => fn(...args)),
  pathForFile: f => { try { return webUtils.getPathForFile(f); } catch (e) { return ''; } }
});
