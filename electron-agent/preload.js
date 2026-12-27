const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAgent', {
  start: (pin, apiUrl) => ipcRenderer.invoke('agent:start', {pin, apiUrl}),
  stop: () => ipcRenderer.invoke('agent:stop'),
  status: () => ipcRenderer.invoke('agent:status'),
  onUpdate: (cb) => ipcRenderer.on('agent:update', (_e, data) => cb(data)),
  isElectron: true,
  platform: process.platform,
});
