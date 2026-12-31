// The few things the game's page may ask the shell for. The same names as in the Android app.
const { contextBridge, ipcRenderer } = require('electron'), ask = k => a => ipcRenderer.sendSync(k, a);
contextBridge.exposeInMainWorld('Droid', { desk: true, ...Object.fromEntries(['load', 'save', 'ready', 'update', 'releases', 'restart', 'full', 'quit', 'kit', 'kitState', 'kitDrop'].map(k => [k, ask(k)])) });
