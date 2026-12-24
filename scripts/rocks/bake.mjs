/**
 * Membuat batu untuk map: bentuk, foto permukaan, dan tingkat rincinya.
 *   npm run rocks                 tulis ulang public/models/rocks dan src/assets/rocks.json
 *   npm run rocks -- --lihat=dir  juga gambar contohnya di dir
 *   npm run rocks -- --foto       hanya fotonya
 * Foto batu dari Texture Haven (CC0), diambil dari paket npm aframe-enviropacks. Bentuknya dipahat `shape.mjs`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { carve, ROCKS } from './shape.mjs';

const file = fileURLToPath(import.meta.url);
if (!isMainThread) {
  parentPort.postMessage(await carve(ROCKS[workerData]));
  process.exit();
}
const { openHost } = await import('../app.mjs'), { Glb } = await import('../glb.mjs');
const root = fileURLToPath(new URL('../..', import.meta.url)), out = join(root, 'public/models/rocks'), look = process.argv.find((a) => a.startsWith('--lihat='))?.slice(8), photosOnly = process.argv.includes('--foto');
const SOURCE = 'aframe-enviropacks@0.10.0', t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} dtk`;
/** Foto asal, dan cara menetralkannya (lihat `photo` di lab.ts). */
const PHOTOS = { mossy: ['mossy_rock', { vivid: 0.62, punch: 0.92, even: 0.75 }], dry: ['rock_05', { vivid: 0.55, punch: 1.05, even: 0.8 }] };

const raw = process.env.ROCKS ?? mkdtempSync(join(tmpdir(), 'rigmo-rocks-'));
if (!existsSync(join(raw, 'package'))) {
  const [{ filename }] = JSON.parse(execFileSync('npm', ['pack', SOURCE, '--json', '--pack-destination', raw], { encoding: 'utf8', shell: process.platform === 'win32' }));
  execFileSync('tar', ['xzf', filename], { cwd: raw });
}
const jpeg = (name, part) => `data:image/jpeg;base64,${readFileSync(join(raw, `package/asset/${name}_2k_jpg/${name}_${part}_2k.jpg`)).toString('base64')}`, bytes = (url) => Buffer.from(url.split(',')[1], 'base64');
mkdirSync(out, { recursive: true });

if (!photosOnly) {
  // Tiap bentuk dipahat di pekerjanya sendiri.
  const glb = new Glb('scripts/rocks'), forms = {}, names = Object.keys(ROCKS), made = await Promise.all(names.map((n) => new Promise((ok, no) => new Worker(file, { workerData: n }).once('message', ok).once('error', no))));
  names.forEach((n, i) => {
    made[i].forEach((m, k) => glb.add(`${n}.${['near', 'mid', 'far'][k]}`, m, 1));
    let reach = 0;
    for (let k = 0; k < made[i][0].position.length; k += 3) reach = Math.max(reach, Math.hypot(...made[i][0].position.slice(k, k + 3)));
    forms[n] = { reach: +reach.toFixed(3) };
    console.log(`  ${n.padEnd(9)} ${made[i].map((m) => m.index.length / 3).join(' + ')} segitiga`);
  });
  writeFileSync(join(out, 'rocks.glb'), glb.bytes());
  writeFileSync(join(root, 'src/assets/rocks.json'), JSON.stringify({ forms }) + '\n');
  console.log(`bentuk ${(glb.at / 1e6).toFixed(1)} MB`, took());
}

const host = await openHost(), page = await host.browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('  halaman:', m.text().slice(0, 600)));
page.on('pageerror', (e) => console.log('  GALAT', e.message));
await page.goto(host.url + 'scripts/rocks/lab.html');
await page.waitForFunction(() => window.lab);
for (const [n, [source, how]] of Object.entries(PHOTOS)) {
  const r = await page.evaluate((a) => window.lab.photo(...a), [jpeg(source, 'diff'), jpeg(source, 'nor'), how]);
  writeFileSync(join(out, `${n}.webp`), bytes(r.color));
  writeFileSync(join(out, `${n}-normal.webp`), bytes(r.normal));
  console.log(`foto ${n} ${((bytes(r.color).length + bytes(r.normal).length) / 1e6).toFixed(2)} MB`, took());
}
writeFileSync(join(out, 'LICENSE.txt'), 'Surface photos "Mossy Rock" and "Rock 05" from Texture Haven, now Poly Haven (https://polyhaven.com), CC0 1.0.\nTaken from the npm package aframe-enviropacks 0.10.0, whose readme lists them as CC0. The rock shapes are made by scripts/rocks.\n');
if (look) {
  mkdirSync(look, { recursive: true });
  for (const v of ['row', 'levels', 'close']) {
    const r = await page.evaluate((v) => window.lab.show(v), v);
    writeFileSync(join(look, `batu-${v}.jpg`), bytes(r.url));
    console.log(v, JSON.stringify(r.drawn), took());
  }
}
await host.close();
if (!process.env.ROCKS) rmSync(raw, { recursive: true, force: true });
process.exit();
