/**
 * Panggung uji akting: film set dimainkan tanpa kotanya, sekitar 0,15 detik per frame. Untuk memeriksa gerak, wajah, dan
 * framing berulang kali sebelum melihatnya di map sungguhan dengan `npm run film`.
 *   npm run akting -- <project> <scene> 100-220:6 [400-460]       lembar frame (tiap 6 frame, bawaan 5)
 *   npm run akting -- <project> <scene> nama_shot:8               satu shot, menurut namanya (spasi jadi garis bawah)
 *   npm run akting -- <project> <scene> --daftar                  semua shot, letaknya, dan panjang filmnya
 *   npm run akting -- <project> <scene> 100-220:40 --mata=x,y,z,tx,ty,tz,mm    dari kamera sendiri, ruang set. Beberapa
 *                                                                 kamera dipisah `/`: tiap frame dipotret dari semuanya
 *   npm run akting -- <project> <scene> --cek[=6]                 muka yang terpotong atau tertutup, per shot
 *   npm run akting -- --wajah                                     semua ekspresi kartun
 *   npm run akting -- --berkas=renders/coba/lari.ts <scene> 0-90:3    panggung coba dari satu berkas, tanpa project
 *   pilihan: --lebar=320  --kolom=6  --keluar=folder (bawaan renders/tinjau/akting)
 * Filmnya memakai `Stage` (src/studio/acting/stage.ts) dan memanggil `open()`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openHost } from './app.mjs';

const args = process.argv.slice(2), flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`)), value = (n) => flag(n)?.split('=')[1];
const file = value('berkas'), words = args.filter((a) => !a.startsWith('--')), [project, scene, ...ranges] = file ? [undefined, ...words] : words, faces = !!flag('wajah');
if (!faces && !((project || file) && scene)) throw new Error('npm run akting -- <project> <scene> <dari-sampai:tiap> | --cek | --wajah');
const dir = value('keluar') ?? join('renders', 'tinjau', 'akting'), w = Number(value('lebar')) || 320, eyes = value('mata')?.split('/').map((c) => c.split(',').map(Number)), cols = Number(value('kolom')) || eyes?.length || 6;
const host = await openHost(), page = await host.browser.newPage({ viewport: { width: 800, height: 600 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/akting.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
await page.route((u) => u.pathname.startsWith('/__rigmo'), (r) => (r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' })));
try {
  await page.goto(host.url + 'akting.html');
  await page.evaluate((a) => { window.want = a; }, { project, scene, file });
  await page.addScriptTag({ type: 'module', content: readFileSync(new URL('./akting-page.js', import.meta.url), 'utf8') });
  await page.waitForFunction(() => window.stage || window.stageError, null, { timeout: 60000 });
  const bad = await page.evaluate(() => window.stageError);
  if (bad) throw new Error(bad);
  mkdirSync(dir, { recursive: true });
  const save = (name, url) => { writeFileSync(join(dir, name), Buffer.from(url.split(',').pop(), 'base64')); console.log('  ' + join(dir, name)); };
  if (faces) save('wajah.jpg', await page.evaluate(() => window.stage.faces(12, 160)));
  else if (flag('daftar')) console.log(await page.evaluate(() => window.stage.list()));
  else if (flag('cek')) console.log(await page.evaluate((s) => window.stage.check(s), Number(value('cek')) || 6));
  else for (const r of ranges) {
    let m = r.match(/^(\d+)(?:-(\d+))?(?::([\d.]+))?$/);
    if (!m) { const [name, step] = r.split(':'), [a, b] = await page.evaluate((n) => window.stage.span(n), name); m = [r, a, b, step]; }
    save(`${scene}_${r.replace(':', '_')}.jpg`, await page.evaluate((a) => window.stage.sheet(...a), [+m[1], +(m[2] ?? m[1]), +(m[3] ?? 5), cols, w, eyes]));
  }
  if (errors.length) console.log('GALAT di halaman:', [...new Set(errors)].slice(0, 5).join(' | '));
} finally {
  await host.close();
}
process.exit(0);
