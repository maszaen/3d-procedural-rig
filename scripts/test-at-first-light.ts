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
import { FORK } from '../projects/at_first_light/skrip/lolos/arus';
import { rope, slide } from '../projects/at_first_light/skrip/lolos/badan';
import { lines, noose } from '../projects/at_first_light/skrip/lolos/badan2';
import { TIP } from '../projects/at_first_light/skrip/lolos/c_kacau';
import { SNAP, WAKE } from '../projects/at_first_light/skrip/lolos/e_pisau';
import { HIT, IN, OUT, WET } from '../projects/at_first_light/skrip/lolos/f_jatuh';
import { FREE, HAUL, LIFT, REACH, SLIP, YANK } from '../projects/at_first_light/skrip/lolos/g_asap';
import { CLUTCH, GONE, LB } from '../projects/at_first_light/skrip/lolos/h_arus';
import { stage as homeward } from '../projects/at_first_light/skrip/pulang/panggung';
import '../projects/at_first_light/skrip/pulang/set';
import { DIM } from '../src/sim/dims';
import { buildSpecTerrain } from '../src/sim/worlds';
import '../projects/at_first_light/skrip/semalam/set';

/** Kameranya di bawah muka air: yang di atas jembatan tidak terlihat dari sana. */
const under = (t: number) => { const [x, y, z] = escape.show.camera(t).eye; return y < level(x, z); };
const FILMS: Record<string, [stage: Stage, rules: RuleOpts, aloft: string[]]> = {
  // Kalimat yang disimpan untuk scene 5 ada di berkas suara yang sama.
  lolos: [escape as unknown as Stage, { crowd: 0, seenOnly: (id, t) => id === 'jack' || !under(t), free: (id, t) => id === 'jack' && t >= TIP, aside: ['i_bangun', 'k_dapat', 'k_naik', 'k_koin', 'k_selamat', 's_lama', 'm_hidup', 'm_gerak', 'j_anak', 'j_tarik'] as never[] }, ['jack', 'sersan']],
  jembatan: [bridge as unknown as Stage, { crowd: 0 }, ['jack', 'sersan', 'rekrut']],
  semalam: [night as unknown as Stage, { crowd: 0, still: ['bunga'] }, ['@rumah']],
  // Di lantai kamar ia jatuh pelan: kakinya masih menahan. Di gua tanahnya menurun terus.
  pulang: [homeward as unknown as Stage, { crowd: 0, still: ['bunga'], hilly: true, calm: ['rumah'] }, ['bunga', 'istri', '@pintu', '@rumah']],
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
  const hung = Array.from({ length: Math.floor((WAKE - 8 - f('mati')(90)) / 6) }, (_, i) => spot('pelvis', f('mati')(90) + i * 6)), hang = hung.reduce((a, b) => a.add(b), hung[0].clone().multiplyScalar(0)).multiplyScalar(1 / hung.length);
  const sway = Math.max(...hung.map((p) => Math.hypot(p.x - hang.x, p.z - hang.z)));
  check(sway < 0.2, 'lolos: di ujung tali badannya diam', `${sway.toFixed(3)} m`);
  const drop = spot('pelvis', SNAP).y - spot('pelvis', IN - 1).y, free = 0.5 * 9.81 * ((IN - 1 - SNAP) / 24) ** 2;
  check(Math.abs(drop - free) < 0.8 && HIT > 38 && HIT < 46, 'lolos: jatuhnya jatuh bebas', `${drop.toFixed(1)} m dalam ${((IN - SNAP) / 24).toFixed(2)} dtk, hitungannya ${free.toFixed(1)} m`);
  check(spot('pelvis', IN).y - Math.max(spot('LF', IN).y, spot('RF', IN).y) > 0.6, 'lolos: masuk air dengan kaki lebih dulu');
  // Gambarnya boleh berganti, orangnya tidak pernah pindah: letak badannya menyambung dari satu frame ke frame berikutnya, dari masuk air sampai tangannya lepas dari batu terakhir.
  let jump = 0, where = 0;
  for (let t = WET + 1; t < GONE; t++) { const d = spot('pelvis', t).distanceTo(spot('pelvis', t - 1)); if (t > WET + 14 && d > jump) { jump = d; where = t; } }
  check(jump < 0.26, 'lolos: di antara gambar di dalam air dan di permukaan ia tidak berpindah', `${jump.toFixed(2)} m di F${where}, muncul pertama kali di F${OUT}`);
  // Ujung talinya terjepit di sela pohon itu. Waktu habis, talinya yang menahan lehernya: tidak lebih jauh, dan tidak kendur.
  let far = 0, near = Infinity;
  for (let t = YANK + 8; t < HAUL; t += 3) { const d = escape.inSet(jack.part('chest', t, [0, 0.03, 0])).distanceTo(FORK); far = Math.max(far, d); near = Math.min(near, d); }
  check(far < rope.long + 0.25 && near > rope.long - 0.45, 'lolos: talinya menahan dia di lehernya', `${near.toFixed(2)} sampai ${far.toFixed(2)} m dari sela pohonnya, talinya ${rope.long.toFixed(2)} m`);
  // Tangannya benar-benar di batunya selama ia bertahan.
  const held = Math.max(...[REACH + 3, SLIP - 7].map((t) => escape.inSet(jack.part('R', t)).distanceTo(slide.bank(t))), ...[CLUTCH + 3, GONE - 7].map((t) => escape.inSet(jack.part('L', t)).distanceTo(slide.last(t))));
  check(held < 0.09, 'lolos: tangannya sampai di batu yang disambarnya', `${(held * 100).toFixed(1)} cm`);
  // Lingkaran jeratnya lewat di luar kepala, sampai benar-benar di depan dadanya.
  let gap = Infinity;
  for (let t = LIFT + 6; t < FREE; t++) { const off = noose.o.off!(t)!, head = jack.part('head', t); for (let i = 0; i < 48; i++) gap = Math.min(gap, head.distanceTo(off.ring((i * Math.PI) / 24)) / DIM.headR); }
  check(gap > 0.98, 'lolos: jeratnya lewat di luar kepala', `${gap.toFixed(2)} kali jari-jari kepala`);
  const gone = spot('pelvis', LB(40));
  check(gone.z > LIP && gone.y < level(gone.x, LIP - 0.2) - 3, 'lolos: arusnya membawa dia lewat bibir air terjun', `${gone.y.toFixed(1)} m`);
  let torn = 0;
  for (let t = WET; t < f('lingkaran kosong')(90); t += 5) { let now = lines[0]; for (const q of lines) if (t >= q.from) now = q; const p = now.at(t); for (let i = 1; i < p.length; i++) torn = Math.max(torn, p[i].distanceTo(p[i - 1])); }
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
