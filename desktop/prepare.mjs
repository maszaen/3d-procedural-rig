/** Menyiapkan aplikasi desktop: halaman dibangun ulang hanya bila kodenya berubah. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { build as bundle } from 'esbuild';

const root = process.cwd(), cache = join(root, 'node_modules', '.cache', 'rigmo-desktop'), pages = join(cache, 'halaman');

export async function prepare({ dev = false } = {}) {
  mkdirSync(cache, { recursive: true });
  await bundle({ entryPoints: ['desktop/main.ts'], outfile: join(cache, 'main.mjs'), bundle: true, platform: 'node', format: 'esm', external: ['electron'], logLevel: 'warning' });
  copyFileSync('desktop/preload.cjs', join(cache, 'preload.cjs'));
  const env = { ...process.env, RIGMO_ROOT: process.env.RIGMO_ROOT ?? root, RIGMO_PAGES: [pages, join(root, 'public')].join(delimiter) };
  delete env.ELECTRON_RUN_AS_NODE;
  if (dev) {
    const { createServer } = await import('vite'), server = await createServer({ server: { host: '127.0.0.1' } });
    await server.listen();
    env.RIGMO_DEV = server.resolvedUrls.local[0];
  } else {
    const newest = (p) => (statSync(p).isDirectory() ? Math.max(0, ...readdirSync(p).map((f) => newest(join(p, f)))) : statSync(p).mtimeMs);
    const made = join(pages, 'index.html'), from = ['src', 'index.html', 'vite.config.ts', 'package.json'];
    if (!existsSync(made) || statSync(made).mtimeMs < Math.max(...from.map(newest))) {
      console.log('Menyiapkan versi terbaru...');
      const { build } = await import('vite');
      // Aset di public/ dibaca langsung dari tempatnya, tidak disalin.
      await build({ logLevel: 'warn', build: { outDir: pages, emptyOutDir: true, copyPublicDir: false } });
    }
  }
  return { main: join(cache, 'main.mjs'), env };
}
