/** Uji aplikasi desktop sungguhan: tersimpan ke disk, pintasan tidak direbut, dan menutup jendela tidak menghilangkan apa pun.
 *  Datanya di folder sementara.   npm run test:desktop */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import electron from 'electron';
import { _electron } from 'playwright-core';
import { prepare } from '../desktop/prepare.mjs';

const linux = process.platform === 'linux';
if (linux && !process.env.DISPLAY) process.exit(spawnSync('xvfb-run', ['-a', '-s', '-screen 0 1600x1000x24', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 1);

const root = mkdtempSync(join(tmpdir(), 'rigmo-desktop-')), home = mkdtempSync(join(tmpdir(), 'rigmo-user-'));
process.env.RIGMO_ROOT = root;
const { main, env } = await prepare();
const start = async () => {
  const app = await _electron.launch({ executablePath: electron, args: [`--user-data-dir=${home}`, ...(linux ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []), main], env, timeout: 60000 });
  const page = await app.firstWindow(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForFunction(() => window.rigmo && !window.rigmo.engine.mapLoad.active, null, { timeout: 120000 });
  await page.evaluate(() => window.rigmo.session.ready);
  return { app, page, errors };
};
const quit = async (app) => {
  const closed = app.waitForEvent('close', { timeout: 30000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await closed;
};
let n = 0;
const ok = (v, text) => {
  assert.ok(v, text);
  n++;
};
try {
  let { app, page, errors } = await start();
  ok(await page.evaluate(() => window.rigmoDesktop === true && window.rigmo.engine.ctrlSafe), 'halaman tahu ia di aplikasi desktop');
  ok(await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('Google Sans') && f.status === 'loaded').length === 2), 'huruf film dimuat dari folder project');
  await page.evaluate(() => window.rigmo.session.newProject('Uji Desktop', 'parkour'));
  const file = join(root, 'projects', 'uji_desktop', 'project.json');
  ok(existsSync(file), `project tertulis: ${readdirSync(root)}`);

  /* Tombol yang dulu direbut browser. */
  await page.evaluate(() => {
    window.keys = [];
    window.addEventListener('keydown', (e) => window.keys.push(`${e.ctrlKey ? 'Ctrl+' : ''}${e.code}`), true);
    window.rigmo.session.setStudioMode('animate');
  });
  for (const k of ['Control+w', 'Alt', 'Control+n', 'Control+t', 'Control+r', 'Space']) await page.keyboard.press(k);
  await page.waitForTimeout(300);
  const keys = await page.evaluate(() => window.keys);
  ok(['Ctrl+KeyW', 'AltLeft', 'Ctrl+KeyN', 'Ctrl+KeyT', 'Ctrl+KeyR', 'Space'].every((k) => keys.includes(k)), `semua tombol sampai: ${keys}`);
  ok((await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 1, 'jendela tetap terbuka');
  ok(await page.evaluate(() => window.rigmo.session.docId === 'uji_desktop'), 'halaman tidak dimuat ulang');

  /* Potongan video besar sampai utuh. */
  const size = await page.evaluate(async () => {
    const post = (step, body) => fetch(`/__rigmo_render/${step}?job=uji`, { method: 'POST', body });
    await post('start');
    const chunk = new Uint8Array(6_000_000).fill(7);
    await post('chunk', chunk);
    await post('chunk', chunk);
    return (await (await fetch('/__rigmo_render/status?job=uji')).json()).frames;
  });
  await page.waitForTimeout(300);
  ok(size === 2 && statSync(join(root, 'renders', 'uji', 'video.h264')).size === 12_000_000, 'data render tertulis utuh');
  ok((await page.evaluate(async () => (await fetch('/audio/sfx/horse_snort.mp3')).arrayBuffer().then((b) => b.byteLength))) > 20000, 'aset terbaca');
  ok((await page.evaluate(async () => (await fetch('/../../package.json')).status)) === 404, 'berkas di luar aset tidak terbaca');

  /* Ubah lalu langsung tutup: tetap tersimpan. */
  await page.evaluate(() => {
    window.rigmo.session.project.summary = 'ditulis sesaat sebelum ditutup';
    window.rigmo.session.commit?.();
  });
  await quit(app);
  const scene = join(root, 'projects', 'uji_desktop', 'scenes');
  ok(readFileSync(join(scene, readdirSync(scene)[0]), 'utf8').includes('ditulis sesaat sebelum ditutup'), 'perubahan terakhir tersimpan saat ditutup');
  assert.deepEqual(errors, []);

  /* Dibuka lagi: project terakhir langsung muncul. */
  ({ app, page, errors } = await start());
  ok(await page.evaluate(() => window.rigmo.session.docId === 'uji_desktop' && window.rigmo.session.project.summary.startsWith('ditulis')), 'project terakhir terbuka lagi');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await quit(app);
  console.log(`desktop ok: ${n} pemeriksaan`);
} finally {
  rmSync(root, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
}
