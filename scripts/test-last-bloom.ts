/** The Last Bloom: aturan film akting untuk tiap scene barunya, dan data scene yang mutakhir. npm test last-bloom */
import { readFileSync } from 'node:fs';
import { filmRules } from '../src/studio/acting/rules';
import { stage as bridge } from '../projects/the_last_bloom/skrip/jembatan/panggung';
import '../projects/the_last_bloom/skrip/jembatan/set';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
for (const [stage, o] of [[bridge, { crowd: 0 }]] as const) {
  console.log(`${stage.id}: ${(stage.show.film24 / 24).toFixed(1)} detik, ${stage.show.takes.length} gambar`);
  for (const [ok, name, detail] of filmRules(stage, o)) check(ok, name, detail);
  const scene = JSON.parse(readFileSync(`projects/the_last_bloom/scenes/${stage.id}.json`, 'utf8'));
  check(scene.duration === stage.show.film24, 'panjang scene sama dengan kodenya', `${scene.duration} dan ${stage.show.film24} frame`);
}
process.exit(bad ? 1 : 0);
