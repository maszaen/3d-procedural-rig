/**
 * Membuat semua tumbuhan untuk map: pohon, semak, bunga, kaktus, rumput. Model, tekstur, dan gambar jarak jauhnya.
 *   npm run trees                 tulis ulang public/models/trees dan src/assets/trees.json
 *   npm run trees -- --lihat=dir  hanya gambar contohnya
 * Ranting, rumput, dan kulit kayu berfoto dari EZ-Tree (Daniel Greenheck, MIT). Bentuknya ditumbuhkan `grow.mjs` dan
 * `small.mjs` menurut `species.mjs`, bunga dan kulit kaktusnya dilukis `draw.ts`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openHost } from '../app.mjs';
import { Glb } from '../glb.mjs';
import { grow } from './grow.mjs';
import { SPECIES } from './species.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)), out = join(root, 'public/models/trees'), look = process.argv.find((a) => a.startsWith('--lihat='))?.slice(8);
const only = process.argv.find((a) => a.startsWith('--jenis='))?.slice(8).split(',');
const SOURCE = '@dgreenheck/ez-tree@1.1.0', t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} dtk`;

/* ───────── bahan mentah ───────── */

const raw = process.env.EZTREE ?? mkdtempSync(join(tmpdir(), 'rigmo-trees-'));
if (!existsSync(join(raw, 'package'))) {
  const [{ filename }] = JSON.parse(execFileSync('npm', ['pack', SOURCE, '--json', '--pack-destination', raw], { encoding: 'utf8', shell: process.platform === 'win32' }));
  execFileSync('tar', ['xzf', filename], { cwd: raw });
}
const art = join(raw, 'package/src/lib/assets'), picture = (p, type) => `data:image/${type};base64,${readFileSync(join(art, p)).toString('base64')}`;
const twigs = Object.fromEntries(['pine', 'oak', 'aspen', 'ash'].map((n) => [n, picture(`leaves/${n}_color.png`, 'png')]));
/** Gambar rumput ada di dalam model GLB-nya. */
function inside(p) {
  const b = readFileSync(join(raw, 'package', p)), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)), v = j.bufferViews[j.images[0].bufferView], at = 28 + n + (v.byteOffset ?? 0);
  return `data:${j.images[0].mimeType};base64,${b.subarray(at, at + v.byteLength).toString('base64')}`;
}
const barks = Object.fromEntries(['pine', 'oak', 'birch', 'willow'].map((n) => [n, { color: picture(`bark/${n}_color_1k.jpg`, 'jpeg'), normal: picture(`bark/${n}_normal_1k.jpg`, 'jpeg') }]));

const host = await openHost(), page = await host.browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', (m) => m.type() !== 'debug' && console.log('  halaman:', m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('  GALAT', e.message));
await page.goto(host.url + 'scripts/trees/lab.html');
await page.waitForFunction(() => window.lab);
const bytes = (url) => Buffer.from(url.split(',')[1], 'base64'), files = {};
/** WebP berisi warna dari satu gambar dan bentuk tepi (alfa) dari gambar lain. */
function join2({ color, shape }) {
  const parts = (b) => { const list = {}; for (let p = 12; p + 8 <= b.length; ) { const n = b.readUInt32LE(p + 4); list[b.toString('latin1', p, p + 4)] ??= b.subarray(p, p + 8 + n + (n & 1)); p += 8 + n + (n & 1); } return list; };
  const a = parts(bytes(color)), b = parts(bytes(shape));
  if (!a['VP8 '] || !b.ALPH) throw new Error('gambar bukan WebP bertepi bening');
  const info = Buffer.from(b.VP8X);
  info[8] = 0x10; // hanya "ada alfa": profil warnanya tidak ikut dibawa
  const body = Buffer.concat([Buffer.from('WEBP'), info, b.ALPH, a['VP8 ']]), head = Buffer.alloc(8);
  head.write('RIFF');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/* ───────── daun, kulit kayu, model ───────── */

const { sheet, atlas } = await page.evaluate((t) => window.lab.leaves(t), twigs);
files['leaves.webp'] = join2(sheet);
const small = await page.evaluate((a) => window.lab.small(a), { grass: inside('src/app/public/grass.glb'), ash: twigs.ash });
files['small.webp'] = join2(small.sheet);
Object.assign(atlas, small.atlas);
barks.cactus = null;
for (const [n, b] of Object.entries(barks)) {
  const r = b ? await page.evaluate((b) => window.lab.bark(b), b) : await page.evaluate(() => window.lab.cactus());
  files[`bark-${n}.webp`] = bytes(r.color);
  files[`bark-${n}-normal.webp`] = bytes(r.normal);
}
console.log('tekstur', took());

const glb = new Glb('scripts/trees');
const info = {}, mixed = (a, b, k) => a + (b - a) * k, r2 = (v) => +v.toFixed(2);
for (const [kind, o] of Object.entries(SPECIES)) {
  if (only && !only.includes(kind)) continue;
  info[kind] = { bark: o.bark, sheet: o.sheet ?? 'leaves', ...(o.bare ? { bare: true } : {}), forms: [] };
  o.seeds.forEach((seed, i) => {
    const tree = grow(o, atlas, seed, i), name = `${kind}${i + 1}`, all = [tree.near.wood, tree.near.leaf], body = o.bare ? all.flatMap((m) => m.position) : tree.near.leaf.position, tall = o.unit ?? Math.max(...all.map((m) => m.position.reduce((h, v, k) => (k % 3 === 1 ? Math.max(h, v) : h), 0)));
    // Lebar tajuk = jarak yang memuat 94% daun, supaya satu ranting yang menjulur tidak ikut dihitung.
    const wide = [], low = [];
    for (let k = 0; k < body.length; k += 3) (wide.push(Math.hypot(body[k], body[k + 2])), low.push(body[k + 1]));
    wide.sort((a, b) => a - b);
    low.sort((a, b) => a - b);
    // Posisi disimpan 16 bit dari 0 sampai `scale`, jadi titik terluar semua versi harus muat.
    const scale = Object.values(tree).flatMap((lod) => Object.values(lod)).reduce((m, part) => part.position.reduce((h, v) => Math.max(h, Math.abs(v)), m), 0) * 1.001;
    for (const lod of ['near', 'mid']) for (const part of ['wood', 'leaf']) if (tree[lod][part].index.length) glb.add(`${name}.${lod}.${part}`, tree[lod][part], scale);
    const reach = wide.at(-1), half = [reach * 1.04, Math.hypot(tall, 2 * reach) * 0.5 * 1.03], bottom = low[Math.floor(low.length * 0.04)];
    // Bentuk polos tajuk untuk tampilan Solid: jari-jari di tujuh ketinggian.
    const hull = Array.from({ length: 7 }, (_, k) => {
      const y = mixed(bottom, tall, k / 6), band = (tall - bottom) / 8, r = [];
      for (let q = 0; q < body.length; q += 3) if (Math.abs(body[q + 1] - y) < band) r.push(Math.hypot(body[q], body[q + 2]));
      return +(r.sort((a, b) => a - b)[Math.floor(r.length * 0.8)] ?? 0).toFixed(2);
    });
    info[kind].forms.push({ name, tall: r2(tall), wide: r2(wide[Math.floor(wide.length * 0.94)]), reach: r2(reach), under: r2(bottom), scale: +scale.toFixed(4), half: half.map((v) => +v.toFixed(3)), hull });
    console.log(`  ${name.padEnd(12)} tinggi ${tall.toFixed(1)} lebar ${wide[Math.floor(wide.length * 0.94)].toFixed(1)}  dekat ${tree.near.wood.index.length / 3}+${tree.near.leaf.index.length / 3}  sedang ${tree.mid.wood.index.length / 3}+${tree.mid.leaf.index.length / 3} segitiga`);
  });
}
files['trees.glb'] = glb.bytes();
console.log(`model ${(files['trees.glb'].length / 1e6).toFixed(1)} MB`, took());

/* ───────── gambar jarak jauh ───────── */

const N = 8, TALL = 144, dataUrl = ([n, b]) => [n, `data:image/webp;base64,${b.toString('base64')}`];
await page.evaluate(([glb, tex, info]) => window.lab.load(glb, tex, info), [files['trees.glb'].toString('base64'), Object.fromEntries(Object.entries(files).filter(([n]) => n.endsWith('.webp')).map(dataUrl)), info]);
for (const [kind, k] of Object.entries(info)) for (const f of k.forms) {
  if (f.tall < 3) continue; // yang kecil tidak perlu gambar jauh
  const px = [Math.max(32, Math.round((TALL * f.half[0]) / f.half[1] / 2) * 2), TALL], r = await page.evaluate((a) => window.lab.shoot(...a), [f.name, k.bark, k.sheet, f.half, f.tall / 2, N, px]);
  files[`far-${f.name}.webp`] = join2(r.color);
  files[`far-${f.name}-normal.webp`] = bytes(r.facing);
}
console.log('jarak jauh', took(), (Object.values(files).reduce((s, b) => s + b.length, 0) / 1e6).toFixed(1) + ' MB semuanya');

if (look) {
  mkdirSync(look, { recursive: true });
  for (const [n, b] of Object.entries(files)) writeFileSync(join(look, n), b);
  for (const lod of ['near', 'mid']) writeFileSync(join(look, `contoh-${lod}.jpg`), bytes(await page.evaluate((lod) => window.lab.show(lod), lod)));
  writeFileSync(join(look, 'contoh-rapat.jpg'), bytes(await page.evaluate(() => window.lab.close())));
  for (const lod of ['near', 'mid']) writeFileSync(join(look, `contoh-kecil-${lod}.jpg`), bytes(await page.evaluate((lod) => window.lab.tiny(lod), lod)));
  console.log('contoh', took());
} else {
  mkdirSync(out, { recursive: true });
  for (const n of readdirSync(out)) if (!files[n] && n !== 'LICENSE.txt') rmSync(join(out, n));
  for (const [n, b] of Object.entries(files)) writeFileSync(join(out, n), b);
  writeFileSync(join(out, 'LICENSE.txt'), `Leaf, grass and bark photos from EZ-Tree 1.1.0 (https://github.com/dgreenheck/ez-tree).\n\n${readFileSync(join(raw, 'package/LICENSE'), 'utf8')}`);
  writeFileSync(join(root, 'src/assets/trees.json'), JSON.stringify({ views: N, kinds: info }) + '\n');
  console.log('tertulis di public/models/trees dan src/assets/trees.json', took());
}
await host.close();
if (!process.env.EZTREE) rmSync(raw, { recursive: true, force: true });
process.exit();
