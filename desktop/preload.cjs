/** Yang boleh diminta halaman dari aplikasi desktop (src/desktop.ts). Semua file dipilih user lewat dialog. */
const { contextBridge, ipcRenderer } = require('electron');
const ask = (name) => (arg, more) => ipcRenderer.invoke(`rigmo:${name}`, arg, more);
contextBridge.exposeInMainWorld('rigmoDesktop', {
  saveAs: ask('saveAs'),
  write: ask('write'),
  open: ask('open'),
  reveal: ask('reveal'),
  folder: ask('folder'),
  changeFolder: ask('changeFolder'),
  boot: (label, progress) => ipcRenderer.send('rigmo:boot', label, progress),
  /** File yang dibuka dengan klik ganda di Explorer. */
  onFile: (fn) => {
    ipcRenderer.on('rigmo:file', (_e, file) => fn(file));
    void ipcRenderer.invoke('rigmo:ready');
  },
});
