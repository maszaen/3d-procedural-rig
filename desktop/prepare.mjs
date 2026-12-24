/** Menyiapkan aplikasi desktop: halaman dibangun ulang hanya bila kodenya berubah, Electron diunduh sekali saja. */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, join } from 'node:path';
import { build as bundle } from 'esbuild';

const root = process.cwd(), cache = join(root, 'node_modules', '.cache', 'rigmo-desktop'), pages = join(cache, 'halaman');
const text = (...p) => readFileSync(join(...p), 'utf8');

/* Satu baris kemajuan yang menimpa dirinya sendiri. Di luar terminal cukup nama tahapnya. */
const live = process.stdout.isTTY, stage = new Map();
let shown = '';
function report(name, done, note = '') {
  if (!live) {
    if (!stage.has(name)) console.log(`${name}...`);
    stage.set(name, '');
    return;
  }
  stage.set(name, `${name} ${Math.floor(done * 100)}%${note}`);
  const line = [...stage.values()].join('   ');
  if (line !== shown) process.stdout.write(`\r\x1b[2K${(shown = line)}`);
}

/** Electron tidak ikut terunduh saat `npm install`. Diunduh di sini sambil halamannya dibangun. */
async function electron() {
  const home = join(root, 'node_modules', 'electron');
  if (existsSync(join(home, 'path.txt')) && existsSync(join(home, 'dist', text(home, 'path.txt')))) return;
  const { downloadArtifact } = createRequire(join(home, 'install.js'))('@electron/get'), name = 'Downloading Electron';
  report(name, 0, ' (one time only)');
  await downloadArtifact({
    version: JSON.parse(text(home, 'package.json')).version, artifactName: 'electron', platform: process.platform, arch: process.arch, checksums: JSON.parse(text(home, 'checksums.json')), cacheRoot: process.env.electron_config_cache,
    downloadOptions: { quiet: true, getProgressCallback: async ({ percent, total }) => report(name, percent, ` of ${Math.round((total ?? 0) / 1048576)} MB (one time only)`) },
  });
  // Berkasnya sudah ada di simpanan Electron, tinggal dibongkar pemasangnya sendiri.
  await new Promise((ok, no) => spawn(process.execPath, [join(home, 'install.js')], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('could not be unpacked')) : ok())));
}

async function halaman() {
  const newest = (p) => (statSync(p).isDirectory() ? Math.max(0, ...readdirSync(p).map((f) => newest(join(p, f)))) : statSync(p).mtimeMs);
  const made = join(pages, 'index.html'), from = ['src', 'index.html', 'vite.config.ts', 'package.json'];
  if (existsSync(made) && statSync(made).mtimeMs >= Math.max(...from.map(newest))) return;
  const name = 'Preparing the page', tally = join(cache, 'modul.txt'), total = existsSync(tally) ? Number(readFileSync(tally, 'utf8')) : 420;
  let n = 0;
  report(name, 0);
  const { build } = await import('vite');
  await build({
    logLevel: 'warn',
    plugins: [{ name: 'kemajuan', moduleParsed: () => report(name, Math.min(0.9, (++n / total) * 0.9)) }],
    // Aset di public/ dibaca langsung dari tempatnya, tidak disalin. Halamannya hanya dibaca dari disk, jadi tidak perlu dipadatkan.
    build: { outDir: pages, emptyOutDir: true, copyPublicDir: false, minify: false, cssMinify: false, reportCompressedSize: false },
  });
  report(name, 1);
  writeFileSync(tally, String(n));
}

export async function prepare({ dev = false } = {}) {
  mkdirSync(cache, { recursive: true });
  await bundle({ entryPoints: ['desktop/main.ts'], outfile: join(cache, 'main.mjs'), bundle: true, platform: 'node', format: 'esm', external: ['electron', 'esbuild'], logLevel: 'warning', banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
  copyFileSync('desktop/preload.cjs', join(cache, 'preload.cjs'));
  const env = { ...process.env, RIGMO_VERSION: JSON.parse(readFileSync('package.json', 'utf8')).version, RIGMO_ROOT: process.env.RIGMO_ROOT ?? root, RIGMO_PAGES: [pages, join(root, 'public')].join(delimiter) };
  delete env.ELECTRON_RUN_AS_NODE;
  const ready = electron().catch((e) => {
    throw new Error(`Electron could not be downloaded (${e.message}). Check the internet and try again, or use "npm run dev" in a browser.`);
  });
  if (dev) {
    const { createServer } = await import('vite'), server = await createServer({ server: { host: '127.0.0.1' } });
    await server.listen();
    env.RIGMO_DEV = server.resolvedUrls.local[0];
  }
  await Promise.all([ready, dev ? undefined : halaman()]);
  if (shown) process.stdout.write('\n');
  return { main: join(cache, 'main.mjs'), env };
}
