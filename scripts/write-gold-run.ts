/** Tulis scene Gold Run dari kode kameranya ke projects/the_last_bloom/. Kamera di file itu ditimpa.
 *  npx esbuild scripts/write-gold-run.ts --bundle --platform=node --outfile=scripts/.w.cjs && node scripts/.w.cjs */
import { projectStore, type ProjectJson } from '../server/projectStore';
import { buildGoldRun } from '../src/films/last_bloom/gold_run/scene';
import { baseMap } from '../src/maps/catalog';
import { RIGMO_FORMAT_ID, RIGMO_VERSION, type RigmoFile } from '../src/studio/rigmoFormat';

const ID = 'the_last_bloom';
const store = projectStore(process.cwd());
const old = store.get(ID) as unknown as RigmoFile | null;
const map = old?.maps[0] ?? { ...structuredClone(baseMap('copper_valley').spec), id: 'map_copper_valley', look: 'wpit07' };
const scene = { ...buildGoldRun(), mapId: map.id, look: old?.projects.find((p) => p.id === buildGoldRun().id)?.look ?? { preset: 'wpit07', values: {} } };
const rest = old?.projects.filter((p) => p.id !== scene.id) ?? [];
const file: RigmoFile = {
  ...(old ?? { format: RIGMO_FORMAT_ID, version: RIGMO_VERSION, title: 'The Last Bloom', customCurvePresets: [] }),
  savedAt: new Date().toISOString(),
  maps: old?.maps ?? [map],
  activeProjectId: scene.id,
  projects: [scene, ...rest],
};
store.put(ID, file as unknown as ProjectJson);
console.log('projects/' + ID, file.projects.map((p) => p.title).join(', '));
