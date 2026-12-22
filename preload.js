const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', (name, ...args) => ipcRenderer.invoke('api', name, args));
