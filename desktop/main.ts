/**
 * Rigmo sebagai aplikasi desktop. Jendelanya tanpa menu browser, jadi Alt, Ctrl+W, dan semua pintasan milik Rigmo.
 * Isinya aplikasi yang sama dengan di browser. Data ditulis ke folder yang sama lewat server/api.ts, tanpa server jaringan.
 * Dijalankan scripts/desktop.mjs (`npm run desktop`).
 */
import { app, BrowserWindow, dialog, Menu, net, protocol, screen, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { rigmoApi } from '../server/api';

/** Folder berisi projects/, maps/, dan looks/. */
const ROOT = process.env.RIGMO_ROOT ?? process.cwd();
/** Tempat mencari halaman dan aset, berurutan. */
const PAGES = (process.env.RIGMO_PAGES ?? path.join(ROOT, 'dist')).split(path.delimiter);
/** Alamat server Vite saat sambil mengedit kode. */
const DEV = process.env.RIGMO_DEV;
const HOME = 'rigmo://studio/';

protocol.registerSchemesAsPrivileged([{ scheme: 'rigmo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null);

const api = rigmoApi(ROOT);
/** Permintaan halaman ke disk, dengan kode yang sama dengan dev server. */
function store(request: Request, url: URL): Promise<Response> {
  const body = request.body ? Readable.fromWeb(request.body as never) : Readable.from([]);
  const req = Object.assign(body, { method: request.method, url: url.pathname + url.search, headers: {} });
  return new Promise((done) => {
    let code = 200, head: Record<string, string> = {};
    const res = {
      writeHead: (c: number, h: Record<string, string>) => void ((code = c), (head = h)),
      end: (text: string) => done(new Response(text, { status: code, headers: head })),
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
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false },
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
async function leave(win: BrowserWindow) {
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
  win.destroy();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    session.defaultSession.setSpellCheckerEnabled(false);
    protocol.handle('rigmo', (request) => {
      const url = new URL(request.url);
      return url.pathname.startsWith('/__rigmo') ? store(request, url) : page(url);
    });
    open();
  });
}
