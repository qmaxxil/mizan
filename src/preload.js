const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qd', {
  post: msg => ipcRenderer.send('qd', msg),
});
