/** At First Light: aturan film akting untuk tiap scene barunya, dan data scene yang mutakhir. Tiap adegan diperiksa di prosesnya
 *  sendiri, empat sekaligus. npm test at-first-light, atau satu adegan saja: npm test at-first-light -- --adegan=semalam/rumah */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { filmRules, groundRule, type RuleOpts, type Verdict } from '../src/studio/acting/rules';
import type { Stage } from '../src/studio/acting/stage';
import { stage as bridge } from '../projects/at_first_light/skrip/jembatan/panggung';
import '../projects/at_first_light/skrip/jembatan/set';
import { stage as night } from '../projects/at_first_light/skrip/semalam/panggung';
import { jack, level, LIP, stage as escape } from '../projects/at_first_light/skrip/lolos/panggung';
import '../projects/at_first_light/skrip/lolos/set';
import { SNAP } from '../projects/at_first_light/skrip/lolos/e_pisau';
import { TIP } from '../projects/at_first_light/skrip/lolos/c_kacau';
import { DIVE } from '../projects/at_first_light/skrip/lolos/g_asap';
import { HIT, IN, OUT, WET } from '../projects/at_first_light/skrip/lolos/f_jatuh';
import { lines, noose } from '../projects/at_first_light/skrip/lolos/badan';
import { EXIT } from '../projects/at_first_light/skrip/lolos/bibir';
import { YANK } from '../projects/at_first_light/skrip/lolos/h_arus';
import { FREE, GRAB, LIFT } from '../projects/at_first_light/skrip/lolos/i_kapten';
import { DIM } from '../src/sim/dims';
import { buildSpecTerrain } from '../src/sim/worlds';
import '../projects/at_first_light/skrip/semalam/set';

/** Kameranya di bawah muka air: yang di atas jembatan tidak terlihat dari sana. */
const under = (t: number) => { const [x, y, z] = escape.show.camera(t).eye; return y < level(x, z); };
const FILMS: Record<string, [stage: Stage, rules: RuleOpts, aloft: string[]]> = {
  lolos: [escape as unknown as Stage, { crowd: 0, seenOnly: (id, t) => id === 'jack' || !under(t), free: (id, t) => id === 'jack' && t >= TIP, aside: ['i_bangun'] as never[] }, ['jack', 'sersan', '@kapten turun', '@dapat juga', '@lilit', '@ayo naik', '@rumahnya', '@sejengkal', '@anak saya', '@lepas jerat', '@lingkaran kosong', '@senapan turun', '@tidak ada yang selamat', '@batu basah']],
  jembatan: [bridge as unknown as Stage, { crowd: 0 }, ['jack', 'sersan', 'rekrut']],
  semalam: [night as unknown as Stage, { crowd: 0, still: ['bunga'] }, ['@rumah']],
};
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
// Tanah map yang dipakai film ini. Kalau mapnya berubah, orang yang jadi melayang atau terbenam ketahuan di sini.
const land = buildSpecTerrain(JSON.parse(readFileSync('projects/at_first_light/project.json', 'utf8')).maps[0]);
for (const [film, [stage, , aloft]] of Object.entries(FILMS)) {
  const [ok, name, detail] = groundRule(stage, (x, z, y) => land.heightAt(x, z, y), aloft);
  check(ok, `${film}: ${name}`, detail);
  const scene = JSON.parse(readFileSync(`projects/at_first_light/scenes/${stage.id}.json`, 'utf8'));
  check(scene.duration === stage.show.film24, `${film}: panjang scene sama dengan kodenya`, `${scene.duration} dan ${stage.show.film24} frame, ${stage.show.takes.length} gambar`);
}
// Lolos. Badan Jack dari papan yang jatuh sampai bibir air terjun satu simulasi: berat, air, dan talinya harus masuk akal.
{
  const show = escape.show, f = (name: string) => show.find(name).f, spot = (part: 'head' | 'pelvis' | 'chest' | 'LF' | 'RF', t: number) => escape.inSet(jack.part(part, t));
  const loose = Array.from({ length: Math.floor((LIFT - 1) / 12) }, (_, i) => i * 12).filter((t) => t >= noose.o.from && noose.o.off?.(t));
  check(!loose.length, 'lolos: jeratnya tidak pernah lepas dari lehernya sebelum ia melepasnya sendiri', loose.slice(0, 5).join(', '));
  // Ayunannya diukur dari tengah ayunannya sendiri, bukan dari satu frame.
  const hung = Array.from({ length: Math.floor((f('jangan gerak')(0) - f('mati')(90)) / 6) }, (_, i) => spot('pelvis', f('mati')(90) + i * 6)), hang = hung.reduce((a, b) => a.add(b), hung[0].clone().multiplyScalar(0)).multiplyScalar(1 / hung.length);
  const sway = Math.max(...hung.map((p) => Math.hypot(p.x - hang.x, p.z - hang.z)));
  check(sway < 0.2, 'lolos: di ujung tali badannya diam', `${sway.toFixed(3)} m`);
  const drop = spot('pelvis', SNAP).y - spot('pelvis', IN - 1).y, free = 0.5 * 9.81 * ((IN - 1 - SNAP) / 24) ** 2;
  check(Math.abs(drop - free) < 0.8 && HIT > 38 && HIT < 46, 'lolos: jatuhnya jatuh bebas', `${drop.toFixed(1)} m dalam ${((IN - SNAP) / 24).toFixed(2)} dtk, hitungannya ${free.toFixed(1)} m`);
  check(spot('pelvis', IN).y - Math.max(spot('LF', IN).y, spot('RF', IN).y) > 0.6, 'lolos: masuk air dengan kaki lebih dulu');
  // Gambarnya boleh berganti, orangnya tidak pernah pindah: letak badannya menyambung dari satu frame ke frame berikutnya.
  let jump = 0, where = 0;
  for (let t = WET + 1; t < DIVE; t++) { const d = spot('pelvis', t).distanceTo(spot('pelvis', t - 1)); if (d > jump) { jump = d; where = t; } }
  check(jump < 0.72, 'lolos: di antara gambar di dalam air dan di permukaan ia tidak berpindah', `${jump.toFixed(2)} m di F${where}, potongannya di F${OUT}`);
  let far = 0;
  for (let t = YANK + 6; t < GRAB; t += 3) far = Math.max(far, jack.part('chest', t).distanceTo(escape.world(EXIT)));
  check(far < 2.0, 'lolos: talinya menahan dia di bibir', `${far.toFixed(2)} m dari celah batunya`);
  // Lingkaran jeratnya lewat di luar kepala, sampai benar-benar di depan dadanya.
  let gap = Infinity;
  for (let t = LIFT + 6; t < FREE; t++) { const off = noose.o.off!(t)!, head = jack.part('head', t); for (let i = 0; i < 48; i++) gap = Math.min(gap, head.distanceTo(off.ring((i * Math.PI) / 24)) / DIM.headR); }
  check(gap > 0.98, 'lolos: jeratnya lewat di luar kepala', `${gap.toFixed(2)} kali jari-jari kepala`);
  const gone = spot('pelvis', FREE + 40);
  check(gone.z > LIP && gone.y < level(gone.x, LIP - 0.2) - 3, 'lolos: sesudah dilepas arusnya membawa dia lewat bibir', `${gone.y.toFixed(1)} m`);
  let torn = 0;
  for (let t = WET; t < FREE - 1; t += 5) { let now = lines[0]; for (const q of lines) if (t >= q.from) now = q; const p = now.at(t); for (let i = 1; i < p.length; i++) torn = Math.max(torn, p[i].distanceTo(p[i - 1])); }
  check(torn < 0.62, 'lolos: talinya tidak pernah melar atau putus', `ruas terpanjang ${torn.toFixed(2)} m`);
}
/** Satu adegan di proses lain: keputusan tiap aturannya. */
const measure = (name: string) => new Promise<Verdict[]>((done) => {
  const p = spawn(process.execPath, ['--no-deprecation', process.argv[1]], { env: { ...process.env, RIGMO_ADEGAN: name } });
  let text = '';
  p.stdout.on('data', (d) => (text += d));
  p.stderr.on('data', (d) => (text += d));
  p.on('close', (code) => done(code === 0 ? text.split('\n').filter((l) => l.startsWith('@[')).map((l) => JSON.parse(l.slice(1)) as Verdict) : [[false, 'pemeriksanya berhenti', text.split('\n').filter((l) => l.trim() && !l.startsWith('THREE.')).slice(-3).join(' ')]]));
});
const pick = (flag: string) => process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3), one = pick('adegan'), only = pick('film');
/** Adegan yang bersebelahan diukur satu proses sampai sekitar 400 frame: menyiapkan simulasinya lebih lama daripada mengukurnya. */
const parts = (film: string, stage: Stage) => { const out: Array<{ name: string; len: number }> = []; let from = '', len = 0; for (const s of stage.show.shots) { from ||= s.name; len += s.len; if (len >= 400 || s === stage.show.shots[stage.show.shots.length - 1]) { out.push({ name: `${film}/${from === s.name ? from : `${from}..${s.name}`}`, len }); from = ''; len = 0; } } return out; };
const queue = one ? [one] : Object.entries(FILMS).filter(([film]) => !only || film === only).flatMap(([film, [stage]]) => parts(film, stage)).sort((a, b) => b.len - a.len).map((q) => q.name);
await Promise.all(Array.from({ length: Math.max(2, Math.min(4, cpus().length)) }, async () => {
  while (queue.length) {
    const name = queue.shift()!, all = await measure(name), wrong = all.filter(([ok]) => !ok);
    if (wrong.length || !all.length) for (const [, rule, detail] of wrong.length ? wrong : [[false, 'tidak ada aturan yang terukur', ''] as Verdict]) check(false, `${name}: ${rule}`, detail);
    else check(true, `${name}: ${all.length} aturan`);
  }
}));
process.exit(bad ? 1 : 0);
