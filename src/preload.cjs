/* What the page may ask the desktop for. Everything else stays out of its reach. */
const { contextBridge, ipcRenderer } = require('electron');
const ask =
  (what) =>
  (...args) =>
    ipcRenderer.invoke('net', what, ...args);
contextBridge.exposeInMainWorld('bpNet', {
  version: () => ask('version')(),
  addresses: () => ask('addresses')(),
  host: (address) => ask('host')(String(address)),
  join: (address, port) => ask('join')(String(address), Number(port)),
  send: (id, text) => ipcRenderer.send('net-send', Number(id), String(text)),
  close: (id) => ask('close')(Number(id)),
  stop: () => ask('stop')(),
  on: (fn) => void ipcRenderer.on('net', (_e, event) => fn(event)),
});
