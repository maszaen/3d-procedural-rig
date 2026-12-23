/** Memberi tahu halaman bahwa ia berjalan di aplikasi desktop (src/desktop.ts). */
require('electron').contextBridge.exposeInMainWorld('rigmoDesktop', true);
