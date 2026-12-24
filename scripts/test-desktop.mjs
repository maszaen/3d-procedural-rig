/** Uji aplikasi desktop sungguhan: tersimpan ke disk, pintasan tidak direbut, dan menutup jendela tidak menghilangkan apa pun.
 *  Datanya di folder sementara.   npm run test:desktop */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { clean, quit, root, start } from './desktop-app.mjs';

let n = 0;
const ok = (v, text) => {
  assert.ok(v, text);
  n++;
};
try {
  let { app, page, errors } = await start({ early: true });
  /* Layar pembuka dulu, jendela utamanya baru muncul setelah siap. */
  const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => ({ splash: w.webContents.getURL().includes('splash.html'), shown: w.isVisible() })));
  const seen = await windows();
  ok(!seen.some((w) => w.splash) || !seen.find((w) => !w.splash).shown || seen.find((w) => w.splash).shown, `jendela utama tidak mendahului layar pembuka: ${JSON.stringify(seen)}`);
  for (let i = 0; i < 400 && (await windows()).length > 1; i++) await page.waitForTimeout(50);
  const [only] = await windows();
  ok(!only.splash && only.shown && !(await page.evaluate(() => window.rigmo.engine.loading.active)), 'jendela utama muncul sesudah map siap, layar pembuka tertutup');
  const bar = await page.evaluate(() => ({ overlay: navigator.windowControlsOverlay?.visible, right: document.querySelector('.app-bar').lastElementChild.getBoundingClientRect().right, free: navigator.windowControlsOverlay?.getTitlebarAreaRect().right ?? innerWidth }));
  ok(bar.overlay && bar.right <= bar.free, `tanpa bingkai, dan menunya tidak tertimpa tombol jendela: ${JSON.stringify(bar)}`);
  ok(await page.evaluate(() => !!window.rigmoDesktop && window.rigmo.engine.ctrlSafe), 'halaman tahu ia di aplikasi desktop');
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
  clean();
}
