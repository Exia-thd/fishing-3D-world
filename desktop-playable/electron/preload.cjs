const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopSave', {
  load: () => ipcRenderer.sendSync('save:load'),
  write: (json) => ipcRenderer.sendSync('save:write', String(json))
});
contextBridge.exposeInMainWorld('desktopApp', {
  isFullscreen: () => ipcRenderer.sendSync('app:isFullscreen'),
  setFullscreen: (on) => ipcRenderer.sendSync('app:setFullscreen', !!on),
  quit: () => ipcRenderer.send('app:quit')
});
