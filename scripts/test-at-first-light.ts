/** At First Light: aturan film akting untuk tiap scene barunya, dan data scene yang mutakhir. Tiap adegan diperiksa di prosesnya
 *  sendiri, empat sekaligus. npm test at-first-light, atau satu adegan saja: npm test at-first-light -- --adegan=semalam/rumah */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { filmRules, type RuleOpts, type Verdict } from '../src/studio/acting/rules';
import type { Stage } from '../src/studio/acting/stage';
import { stage as bridge } from '../projects/at_first_light/skrip/jembatan/panggung';
import '../projects/at_first_light/skrip/jembatan/set';
import { stage as night } from '../projects/at_first_light/skrip/semalam/panggung';
import '../projects/at_first_light/skrip/semalam/set';

const FILMS: Record<string, [Stage, RuleOpts]> = { jembatan: [bridge as unknown as Stage, { crowd: 0 }], semalam: [night as unknown as Stage, { crowd: 0, still: ['bunga'] }] };
const job = process.env.RIGMO_ADEGAN;
if (job) {
  const [film, only] = job.split('/'), [stage, o] = FILMS[film];
  for (const verdict of filmRules(stage, { ...o, only })) console.log('@' + JSON.stringify(verdict));
  process.exit(0);
}

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
for (const [film, [stage]] of Object.entries(FILMS)) {
  const scene = JSON.parse(readFileSync(`projects/at_first_light/scenes/${stage.id}.json`, 'utf8'));
  check(scene.duration === stage.show.film24, `${film}: panjang scene sama dengan kodenya`, `${scene.duration} dan ${stage.show.film24} frame, ${stage.show.takes.length} gambar`);
}
/** Satu adegan di proses lain: keputusan tiap aturannya. */
const measure = (name: string) => new Promise<Verdict[]>((done) => {
  const p = spawn(process.execPath, ['--no-deprecation', process.argv[1]], { env: { ...process.env, RIGMO_ADEGAN: name } });
  let text = '';
  p.stdout.on('data', (d) => (text += d));
  p.stderr.on('data', (d) => (text += d));
  p.on('close', (code) => done(code === 0 ? text.split('\n').filter((l) => l.startsWith('@[')).map((l) => JSON.parse(l.slice(1)) as Verdict) : [[false, 'pemeriksanya berhenti', text.split('\n').filter((l) => l.trim() && !l.startsWith('THREE.')).slice(-3).join(' ')]]));
});
const one = process.argv.find((a) => a.startsWith('--adegan='))?.slice(9);
const queue = one ? [one] : Object.entries(FILMS).flatMap(([film, [stage]]) => stage.show.shots.map((s) => ({ name: `${film}/${s.name}`, len: s.len }))).sort((a, b) => b.len - a.len).map((q) => q.name);
await Promise.all(Array.from({ length: Math.max(2, Math.min(4, cpus().length)) }, async () => {
  while (queue.length) {
    const name = queue.shift()!, all = await measure(name), wrong = all.filter(([ok]) => !ok);
    if (wrong.length || !all.length) for (const [, rule, detail] of wrong.length ? wrong : [[false, 'tidak ada aturan yang terukur', ''] as Verdict]) check(false, `${name}: ${rule}`, detail);
    else check(true, `${name}: ${all.length} aturan`);
  }
}));
process.exit(bad ? 1 : 0);
