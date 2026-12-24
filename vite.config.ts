import type { AddressInfo } from 'node:net';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { rigmoApi } from './server/api';

const root = import.meta.dirname;
/** Folder data: ditulis selagi mengedit, jadi jangan memicu muat ulang halaman. */
const data = ['projects', 'maps', 'looks', 'actor-anim', 'renders', 'logs', 'rigmo-data', 'arsip'].map((d) => path.join(root, d) + path.sep);

/** Simpan project, map, look, dan render ke disk (lihat server/api.ts). */
const rigmoDisk = (): Plugin => ({
  name: 'rigmo-disk',
  configureServer(server) {
    const api = rigmoApi(root), { httpServer } = server;
    server.middlewares.use((req, res, next) => {
      if (!api(req, res)) next();
    });
    // Uji dan skrip membuka halamannya sendiri: jangan merebut pintu aplikasi yang sedang dipakai.
    if (!process.env.RIGMO_QUIET) httpServer?.once('listening', () => api.openDoor(`http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`));
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), rigmoDisk()],
  server: { watch: { ignored: [(file: string) => data.some((d) => path.resolve(file).startsWith(d))] } },
  resolve: { alias: { '@': path.resolve(root, 'src'), rigmo: path.resolve(root, 'src') } },
});
