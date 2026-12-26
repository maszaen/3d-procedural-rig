/** Tulis scene dari kode ke folder project:
 *    npm run scene -- the_last_bloom/gold_run            pemeran, gerak, dan suaranya saja
 *    npm run scene -- the_last_bloom/gold_run --kamera   kamera, look, dan key aktornya juga ditimpa
 *  Kamera dan look yang diatur di Studio milik pemilik project, jadi tanpa --kamera tidak pernah disentuh. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { projectStore, type ProjectJson } from '../server/projectStore';
import { baseMap } from '../src/maps/catalog';
import { moveRecord } from '../src/sim/acting/moveList';
import { stages } from '../src/sim/acting/show';
import type { FilmSource } from '../src/studio/filmKit';
import { copyMap, parseRigmoJson, RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile } from '../src/studio/rigmoFormat';

const [path, ...flags] = process.argv.slice(2);
if (!path) throw new Error('npm run scene -- <project>/<scene> [--kamera]');
const [home, part] = path.split('/'), { default: film } = (await import(`../projects/${home}/skrip/${part}/scene.ts`)) as { default: FilmSource };
const store = projectStore(process.cwd()), saved = store.get(film.project), old = saved && parseRigmoJson(JSON.stringify(saved)), made = film.build();
const maps = old?.maps ?? [copyMap(baseMap(film.map).spec)], now = old?.projects.find((p) => p.id === made.id);
const own = typeof film.look === 'object' ? film.look : { preset: film.look ?? maps[0].look ?? 'map', values: {} };
const fresh = { ...made, mapId: now?.mapId ?? maps[0].id, look: now?.look ?? own };
const over = flags.includes('--kamera') || !now;
if (now && over) {
  const file = `projects/${film.project}/scenes/${made.id}.json`, bin = 'rigmo-data/trash';
  mkdirSync(bin, { recursive: true });
  if (existsSync(file)) copyFileSync(file, `${bin}/${new Date().toISOString().replace(/[:.]/g, '-')}_${made.id}.json`);
}
const scene = over ? { ...fresh, look: film.look ? own : { preset: fresh.look.preset, values: {} } } : { ...now, summary: fresh.summary, duration: fresh.duration, aiStage: fresh.aiStage, audioMood: fresh.audioMood };
const file: RigmoFile = {
  ...(old ?? { format: RIGMO_FORMAT_ID, version: RIGMO_VERSION, title: film.title, customCurvePresets: [] }),
  savedAt: new Date().toISOString(),
  maps,
  activeProjectId: scene.id,
  projects: now ? old!.projects.map((p) => (p.id === scene.id ? scene : p)) : [...(old?.projects ?? []), scene],
};
// Scene lain ditulis balik persis seperti semula: yang diperbarui cuma scene ini.
const others = file.projects.filter((p) => p.id !== scene.id).map((p) => `projects/${film.project}/scenes/${p.id}.json`).filter((f) => existsSync(f)).map((f) => [f, readFileSync(f, 'utf8')] as const);
store.put(film.project, file as unknown as ProjectJson);
for (const [f, text] of others) writeFileSync(f, text);
// Film akting: gerakan tiap pemainnya dicatat di sebelah skripnya.
const stage = stages.get(scene.id), record = stage && moveRecord(scene.title, stage);
if (record) writeFileSync(`projects/${home}/skrip/${part}/GERAKAN.md`, record);
console.log(`projects/${film.project}/scenes/${scene.id}.json`, over ? 'ditulis lengkap' : 'diperbarui, kamera dan look dibiarkan');
