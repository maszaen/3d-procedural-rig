/**
 * Rigmo sebagai aplikasi desktop. Jendelanya tanpa menu browser, jadi Alt, Ctrl+W, dan semua pintasan milik Rigmo.
 * Isinya aplikasi yang sama dengan di browser. Data ditulis ke folder yang sama lewat server/api.ts, tanpa server jaringan.
 * Dijalankan scripts/desktop.mjs (`npm run desktop`), atau terpasang lewat installer (desktop/installer.mjs).
 */
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, session, shell } from 'electron';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { rigmoApi } from '../server/api';
import { prepareWorkspace } from './workspace';

/* Pengaturan aplikasi di komputer ini: folder kerja dan folder terakhir tiap jenis file. */
interface Settings { root?: string; dirs?: Record<string, string> }
const settingsFile = path.join(app.getPath('userData'), 'pengaturan.json');
const settings: Settings = (() => {
  try {
    return JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Settings;
  } catch {
    return {};
  }
})();
const keep = (patch: Settings) => {
  Object.assign(settings, patch);
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 1));
};

/** Dijalankan dari kode sumber: folder kerjanya folder kode itu. */
const FIXED = process.env.RIGMO_ROOT;
/** Folder kerja, berisi projects/, maps/, dan looks/. */
const ROOT = FIXED ?? settings.root ?? path.join(app.getPath('documents'), 'Rigmo Max');
if (!FIXED) {
  // Berkas aplikasi yang terpasang, disusun desktop/installer.mjs.
  process.env.ESBUILD_BINARY_PATH = path.join(process.resourcesPath, 'alat', process.platform === 'win32' ? 'esbuild.exe' : 'esbuild');
  process.env.RIGMO_ESBUILD = pathToFileURL(path.join(process.resourcesPath, 'alat', 'esbuild.cjs')).href;
  prepareWorkspace(ROOT, process.resourcesPath, process.env.APPIMAGE ?? process.execPath);
}
/** Tempat mencari halaman dan aset, berurutan. */
const PAGES = process.env.RIGMO_PAGES?.split(path.delimiter) ?? [path.join(import.meta.dirname, 'halaman'), path.join(process.resourcesPath, 'publik')];
/** Tiap folder kerja punya simpanan browser sendiri, supaya daftar project-nya tidak tercampur. */
const PARTITION = FIXED ? undefined : `persist:${createHash('sha1').update(path.resolve(ROOT)).digest('hex').slice(0, 12)}`;
/** Alamat server Vite saat sambil mengedit kode. */
const DEV = process.env.RIGMO_DEV;
const HOME = 'rigmo://studio/';

protocol.registerSchemesAsPrivileged([{ scheme: 'rigmo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null);

/** Tempat yang dipilih user lewat dialog. Hanya ke sini halaman boleh menulis di luar folder kerja. */
const granted = new Set<string>();
const api = rigmoApi(ROOT, { granted });
/** Permintaan halaman ke disk, dengan kode yang sama dengan dev server. */
function store(request: Request, url: URL): Promise<Response> {
  const body = request.body ? Readable.fromWeb(request.body as never) : Readable.from([]);
  const req = Object.assign(body, { method: request.method, url: url.pathname + url.search, headers: {} });
  return new Promise((done) => {
    let code = 200, head: Record<string, string> = {};
    const res = {
      writeHead: (c: number, h: Record<string, string>) => void ((code = c), (head = h)),
      end: (body: string | Uint8Array<ArrayBuffer>) => done(new Response(body, { status: code, headers: head })),
    };
    if (!api(req as never, res as never)) done(new Response('', { status: 404 }));
  });
}
function page(url: URL): Promise<Response> | Response {
  const name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  for (const dir of PAGES) {
    const file = path.join(dir, name);
    if (file.startsWith(dir + path.sep) && fs.existsSync(file)) return net.fetch(pathToFileURL(file).toString());
  }
  return new Response('', { status: 404 });
}

/* Ukuran dan letak jendela terakhir. */
const memory = () => path.join(app.getPath('userData'), 'jendela.json');
type Frame = Electron.Rectangle & { full?: boolean; max?: boolean };
function lastFrame(): Partial<Frame> {
  try {
    const f = JSON.parse(fs.readFileSync(memory(), 'utf8')) as Frame;
    const seen = screen.getAllDisplays().some(({ workArea: a }) => f.x < a.x + a.width - 80 && f.x + f.width > a.x + 80 && f.y >= a.y - 10 && f.y < a.y + a.height - 80);
    return seen ? f : { max: f.max };
  } catch {
    return { max: true };
  }
}

function open() {
  const f = lastFrame();
  const win = new BrowserWindow({
    x: f.x, y: f.y, width: f.width ?? 1600, height: f.height ?? 960, minWidth: 900, minHeight: 600, show: false,
    backgroundColor: '#161616', title: 'Rigmo Max', autoHideMenuBar: true, fullscreen: !!f.full,
    // Render film tetap jalan saat jendelanya di belakang.
    webPreferences: { partition: PARTITION, preload: path.join(import.meta.dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  if (f.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  const { webContents: web } = win;
  web.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  web.on('will-navigate', (e, url) => {
    if (!url.startsWith(DEV ?? HOME)) e.preventDefault();
  });
  // Dua tombol milik jendela. Selain ini semuanya sampai ke Rigmo.
  web.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown') return;
    if (key.key === 'F11') win.setFullScreen(!win.isFullScreen());
    else if (key.key === 'F12') web.toggleDevTools();
    else return;
    e.preventDefault();
  });
  win.on('close', (e) => {
    e.preventDefault();
    void leave(win);
  });
  void win.loadURL(DEV ?? HOME);
}

/** Simpan dulu, baru tutup. */
let leaving = false;
async function leave(win: BrowserWindow, then = () => win.destroy()) {
  if (leaving) return;
  leaving = true;
  const ask = (text: string) => dialog.showMessageBoxSync(win, { type: 'question', message: text, buttons: ['Kembali', 'Tutup saja'], defaultId: 0, cancelId: 0, noLink: true }) === 1;
  const run = <T,>(code: string) => Promise.race([win.webContents.executeJavaScript(code) as Promise<T>, new Promise<null>((r) => setTimeout(() => r(null), 5000))]).catch(() => null);
  const busy = await run<boolean>("window.rigmo?.stage.renderJob?.state === 'rendering'");
  if (busy && !ask('Render film masih berjalan. Tutup dan batalkan?')) return void (leaving = false);
  const saved = await run<boolean>('window.rigmo ? window.rigmo.session.saveNow() : true');
  if (saved !== true && !ask('Perubahan terakhir belum tersimpan ke disk. Tutup saja?')) return void (leaving = false);
  const frame: Frame = { ...win.getNormalBounds(), full: win.isFullScreen(), max: win.isMaximized() };
  fs.mkdirSync(path.dirname(memory()), { recursive: true });
  fs.writeFileSync(memory(), JSON.stringify(frame));
  then();
}

/* ───────── dialog file ───────── */

interface Pick { title?: string; label: string; ext: string[]; name?: string; many?: boolean }
const lastDir = (ext: string) => settings.dirs?.[ext] ?? app.getPath(ext === 'mp4' ? 'videos' : 'documents');
const remember = (ext: string, file: string) => keep({ dirs: { ...settings.dirs, [ext]: path.dirname(file) } });
const winOf = (e: Electron.IpcMainInvokeEvent) => BrowserWindow.fromWebContents(e.sender)!;

ipcMain.handle('rigmo:saveAs', async (e, { title, label, ext: [ext], name = '' }: Pick) => {
  const { filePath } = await dialog.showSaveDialog(winOf(e), { title, defaultPath: path.join(lastDir(ext), name), filters: [{ name: label, extensions: [ext] }] });
  if (!filePath) return null;
  remember(ext, filePath);
  granted.add(filePath);
  return filePath;
});
ipcMain.handle('rigmo:write', async (_e, file: string, bytes: Uint8Array) => {
  if (!granted.has(file)) throw new Error('Tempat simpan belum dipilih.');
  await fs.promises.writeFile(file, bytes);
});
ipcMain.handle('rigmo:open', async (e, { title, label, ext, many }: Pick) => {
  const { filePaths } = await dialog.showOpenDialog(winOf(e), { title, defaultPath: lastDir(ext[0]), filters: [{ name: label, extensions: ext }], properties: many ? ['openFile', 'multiSelections'] : ['openFile'] });
  if (filePaths[0]) remember(ext[0], filePaths[0]);
  return Promise.all(filePaths.map(async (f) => ({ name: path.basename(f), bytes: await fs.promises.readFile(f) })));
});
ipcMain.handle('rigmo:reveal', (_e, file?: string) => {
  const at = path.resolve(file ?? ROOT), inside = at === path.resolve(ROOT) || at.startsWith(path.resolve(ROOT) + path.sep);
  if (!inside && !granted.has(at)) return;
  if (fs.existsSync(at) && fs.statSync(at).isDirectory()) void shell.openPath(at);
  else shell.showItemInFolder(at);
});
ipcMain.handle('rigmo:folder', () => ({ path: ROOT, fixed: !!FIXED }));
ipcMain.handle('rigmo:changeFolder', async (e) => {
  const win = winOf(e), { filePaths } = await dialog.showOpenDialog(win, { title: 'Pilih folder kerja', defaultPath: ROOT, properties: ['openDirectory', 'createDirectory'] });
  if (FIXED || !filePaths[0] || path.resolve(filePaths[0]) === path.resolve(ROOT)) return false;
  await leave(win, () => {
    keep({ root: filePaths[0] });
    app.relaunch();
    app.exit();
  });
  return true;
});

/* File .rigmo yang dibuka dengan klik ganda. Halaman menerimanya setelah siap. */
let ready = false;
const queue: string[] = [];
const filesIn = (argv: string[]) => argv.filter((a) => /\.rigmo$/i.test(a) && fs.existsSync(a));
function deliver(files: string[]) {
  queue.push(...files);
  const [win] = BrowserWindow.getAllWindows();
  if (!ready || !win) return;
  for (const f of queue.splice(0)) win.webContents.send('rigmo:file', { name: path.basename(f), bytes: fs.readFileSync(f) });
}
ipcMain.handle('rigmo:ready', () => {
  ready = true;
  deliver([]);
});

/** Pintu untuk perintah `rigmo` di komputer ini. Hanya satu alamat yang dilayani, dan hanya dengan kuncinya. */
function door() {
  const server = http.createServer((req, res) => {
    if (!req.url?.startsWith('/__rigmo_order') || !api(req, res)) res.writeHead(404).end();
  });
  server.requestTimeout = 0;
  server.listen(0, '127.0.0.1', () => api.openDoor(`http://127.0.0.1:${(server.address() as AddressInfo).port}`));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
    deliver(filesIn(argv));
  });
  app.on('open-file', (e, file) => {
    e.preventDefault();
    deliver([file]);
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    const ses = PARTITION ? session.fromPartition(PARTITION) : session.defaultSession;
    ses.setSpellCheckerEnabled(false);
    ses.protocol.handle('rigmo', (request) => {
      const url = new URL(request.url);
      return url.pathname.startsWith('/__rigmo') ? store(request, url) : page(url);
    });
    // Sambil mengedit kode, halamannya dari Vite tapi datanya tetap lewat aplikasi ini.
    if (DEV) {
      ses.protocol.handle('http', (request) => {
        const url = new URL(request.url);
        return url.origin === new URL(DEV).origin && url.pathname.startsWith('/__rigmo') ? store(request, url) : net.fetch(request, { bypassCustomProtocolHandlers: true });
      });
    }
    door();
    queue.push(...filesIn(process.argv));
    open();
  });
}
