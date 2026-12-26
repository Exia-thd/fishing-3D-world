const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopSave', {
  load: () => ipcRenderer.sendSync('save:load'),
  write: (json) => ipcRenderer.sendSync('save:write', String(json))
});
