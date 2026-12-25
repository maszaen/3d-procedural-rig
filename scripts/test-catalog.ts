/** Katalog: semua yang bisa dipakai ulang terdaftar, alatnya masih ada, dan docs/katalog.md mutakhir.
 *  npm test catalog [-- --tulis] */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { ASSETS, asset, type AssetEntry, type AssetId } from '../src/assets/catalog';
import { catalogMarkdown, SCENE_ACTIONS, SECTIONS, TOOLS } from '../src/catalog';
import { BASE_MAPS } from '../src/maps/catalog';
import { SceneBuilder } from '../src/studio/filmKit';

const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const code = files('src').filter((f) => /\.tsx?$/.test(f)), read = (f: string) => readFileSync(f, 'utf8');

/* Setiap entri lengkap dan unik. */
for (const s of SECTIONS) {
  statSync(s.file);
  assert.ok(s.rows.length, s.title);
  assert.equal(new Set(s.rows.map((r) => r[0])).size, s.rows.length, `${s.title}: id kembar`);
  for (const r of s.rows) assert.equal(r.length, s.head.length, `${s.title}: ${r[0]}`);
}
for (const [name, file] of TOOLS) assert.ok(!file.startsWith('projects/'), `${name} masih di folder project: alat milik aplikasi, pindahkan ke src atau scripts`);
for (const [name, file] of TOOLS) assert.match(read(file), new RegExp(`export (?:async )?(?:function\\*?|const|class|interface|type) ${name}\\b`), `${name} tidak ada di ${file}`);

/* Semua perintah SceneBuilder terdaftar. */
const inner = new Set(['f', 'kid', 'build', 'dur', 'lineLen', 'gapShot', 'actor', 'horse', 'constructor', 'rebuildWarp', 'gapStartF', 'makeCamera', 'transformKey']);
const have = Object.getOwnPropertyNames(SceneBuilder.prototype).filter((m) => !inner.has(m)).sort();
assert.deepEqual(SCENE_ACTIONS.map(([m]) => m).sort(), have, 'daftarkan perintah baru di SCENE_ACTIONS');

/* Setiap benda bisa dibuat, berdiri di lantai, dan punya ukuran. */
for (const [id, a] of Object.entries(ASSETS) as Array<[AssetId, AssetEntry]>) {
  if (a.glb) {
    statSync('public' + a.glb.url);
    continue;
  }
  const o = asset(id), size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  assert.ok(size.length() > 0.01 && size.length() < 400, `${id}: ukuran ${size.toArray().map((v) => v.toFixed(2))}`);
  // Segitiga yang bisa tergambar tapi tidak punya arah muka: terangnya bukan angka, gambarnya berbintik hitam. Yang dua titiknya kembar tidak pernah tergambar.
  o.traverse((m) => {
    const g = (m as THREE.Mesh).geometry, n = g?.attributes.normal, p = g?.attributes.position;
    if (!n || !(m as THREE.Mesh).isMesh) return;
    for (let i = 0, end = g.index?.count ?? p.count; i + 2 < end; i += 3) {
      const k = [0, 1, 2].map((c) => g.index?.getX(i + c) ?? i + c);
      if (k.every((q) => Math.hypot(n.getX(q), n.getY(q), n.getZ(q)) > 0.5)) continue;
      const [a, b, c] = k.map((q) => new THREE.Vector3().fromBufferAttribute(p, q));
      assert.ok(a.equals(b) || b.equals(c) || c.equals(a), `${id}: ${m.name || 'mesh'} segitiga ${i / 3} tidak punya arah muka`);
    }
  });
}
for (const m of BASE_MAPS) statSync('public' + m.thumb);

/* Mesin dan Studio tidak pernah menyebut satu project. Yang khusus satu film tinggal di folder project-nya. */
const projects = readdirSync('projects'), scenes = projects.flatMap((p) => readdirSync(`projects/${p}/scenes`).map((f) => f.slice(0, -5)));
for (const f of code) {
  const text = read(f);
  for (const id of [...projects, ...scenes]) assert.ok(!text.includes(`'${id}'`), `${f} menyebut ${id}: pindahkan ke projects/<project>/skrip`);
  assert.ok(!/from '[^']*\/skrip\//.test(text), `${f} mengimpor kode film`);
}

const doc = 'docs/katalog.md';
if (process.argv.includes('--tulis')) writeFileSync(doc, catalogMarkdown());
assert.equal(readFileSync(doc, 'utf8'), catalogMarkdown(), 'docs/katalog.md basi, jalankan npm test catalog -- --tulis');
console.log(`katalog ok: ${SECTIONS.reduce((n, s) => n + s.rows.length, 0)} entri dalam ${SECTIONS.length} bagian`);
