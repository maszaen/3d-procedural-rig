/** Jadwal suara satu film akting: jam tiap shot, tanda, bunyi, ucapan, dan letak tokoh di layar, dalam frame film.
 *    npm run ts -- scripts/suara/jadwal.ts <project>/<film> <keluar.json> */
import { writeFileSync } from 'node:fs';
import { soundSchedule } from '../../src/sim/acting/schedule';
import { stages } from '../../src/sim/acting/show';
import type { FilmSource } from '../../src/studio/filmKit';

const [path, out] = process.argv.slice(2);
if (!path || !out) throw new Error('npm run ts -- scripts/suara/jadwal.ts <project>/<film> <keluar.json>');
const [home, part] = path.split('/'), { default: film } = (await import(`../../projects/${home}/skrip/${part}/scene.ts`)) as { default: FilmSource };
const { id } = film.build(), stage = stages.get(id);
if (!stage) throw new Error(`${path} tidak memakai panggung akting (Stage.open)`);
const plan = soundSchedule(stage);
writeFileSync(out, JSON.stringify(plan));
console.log(`${id}: ${plan.frames} frame film, ${plan.cues.length} bunyi, ${plan.voices.length} ucapan`);
