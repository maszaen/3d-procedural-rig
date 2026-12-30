/** At First Light: aturan film akting untuk tiap scene barunya, dan data scene yang mutakhir. Tiap adegan diperiksa di prosesnya
 *  sendiri, empat sekaligus. npm test at-first-light, atau satu adegan saja: npm test at-first-light -- --adegan=semalam/rumah */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Line3, Vector3 } from 'three';
import { filmRules, groundRule, type RuleOpts, type Verdict } from '../src/studio/acting/rules';
import type { Stage } from '../src/studio/acting/stage';
import { stage as bridge } from '../projects/at_first_light/skrip/jembatan/panggung';
import '../projects/at_first_light/skrip/jembatan/set';
import { stage as night } from '../projects/at_first_light/skrip/semalam/panggung';
import { stage as escape, jack, sergeant, OFF, IMPACT, CLEAR, LIFT, FREE, FLICK, bonds, track, WATER } from '../projects/at_first_light/skrip/lolos/panggung';
import { lift } from '../projects/at_first_light/skrip/lolos/set';
import { waterEntry } from '../src/assets/waterEntry';
import { RagdollSim } from '../src/sim/ragdoll';
import { DIM } from '../src/sim/dims';
import { buildSpecTerrain } from '../src/sim/worlds';
import '../projects/at_first_light/skrip/semalam/set';

function referencePosition(id: string,t: number) {
  const q = track.samples[t-track.from];
  if (id === 'jack' && q && t >= OFF) return new Vector3(0,q[11],q[10]);
}
const FILMS: Record<string, [stage: Stage, rules: RuleOpts, aloft: string[]]> = {
  lolos: [escape as unknown as Stage, { crowd: 0, referencePosition }, ['jack', 'sersan']],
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
// Lolos. Periksa ruang bebas jerat dan urutan gerak di dunia, terlepas dari sudut kamera.
check(FLICK < FREE && bonds.slip.at(FLICK) === 0 && bonds.slip.at(LIFT) === 1, 'lolos: tangan baru lepas setelah lontaran');
let gap = Infinity;
for (let f = LIFT + 4; f <= OFF + 10; f++) {
  const loop = lift(f),
    head = jack.part('head', f);
  for (let i = 0; i < 64; i++) gap = Math.min(gap, head.distanceTo(loop.ring((i * Math.PI) / 32)));
}
check(gap > DIM.headR + 0.0155, 'lolos: jerat melewati kepala', gap.toFixed(3) + ' m dari pusat kepala');
// bones() mengembalikan ruang pijakan. Pindahkan ke dunia untuk membandingkannya dengan jerat.
let clearance = Infinity;
for (let t = OFF; t <= OFF + 12; t += 0.5) {
  const loop = lift(t),
    m = jack.space!(t),
    nearest = new Vector3();
  const ring = Array.from({ length: 64 }, (_, i) => loop.ring((i * Math.PI) / 32));
  for (const [, a, b, radius] of jack.bones(t)) {
    const bone = new Line3(a.applyMatrix4(m), b.applyMatrix4(m));
    for (const p of ring) clearance = Math.min(clearance, bone.closestPointToPoint(p, true, nearest).distanceTo(p) - radius - 0.0155);
  }
}
check(clearance > 0, 'lolos: tubuh melewati jerat kosong saat salto', clearance.toFixed(3) + ' m');
const frames = Array.from({ length: IMPACT - track.from + 1 }, (_, i) => i + track.from);
const inverted = frames.find((f) => jack.part('head', f).y < jack.part('pelvis', f).y - 0.44);
check(CLEAR < OFF && !!inverted && inverted > OFF, 'lolos: kepala di bawah pinggul saat salto', 'F' + inverted);
const ref = track.samples,
  entry = ref[IMPACT - track.from];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const tilt = (q: number[]) => Math.atan2(0.28 * Math.sin(q[3]) + 0.22 * Math.sin(q[4]), 0.28 * Math.cos(q[3]) + 0.22 * Math.cos(q[4]));
let error = 0,
  pathError = 0,
  spin = 0,
  lastAngle = 0;
for (const f of frames.slice(9)) {
  const q = ref[f - track.from],
    world = jack.space!(f),
    bones = jack.bones(f);
  const angle = (index: number, reverse = false) => {
    const [, a, b] = bones[index],
      v = b.clone().sub(a).transformDirection(world);
    if (reverse) v.negate();
    return Math.atan2(v.y, v.z);
  };
  const torso = tilt(q);
  const actual = angle(0);
  if (lastAngle) spin += wrap(actual - lastAngle);
  lastAngle = actual;
  error = Math.max(error, Math.abs(wrap(actual - torso)));
  for (const i of [0, 6]) {
    for (const [k, target, back] of [
      [2, 6, false],
      [3, 7, false],
      [5, 2, true],
      [6, 1, true],
      [7, 0, true],
    ] as const)
      error = Math.max(error, Math.abs(wrap(angle(k + i, back) - q[target])));
  }
  if (f > OFF) {
    const hip = jack.part('pelvis', f);
    pathError = Math.max(pathError, Math.abs(hip.y - WATER - q[9]), Math.abs(hip.z - escape.origin[2] - 2.42 - q[8]));
  }
}
// Tubuh sudah condong pada awal rekaman. Hitung jumlah putaran setelah mengurangi selisih postur kedua ujung.
const turns = (spin - wrap(tilt(entry) - tilt(ref[9]))) / (2 * Math.PI);
check(
  track.n === 1 && track.height === 15 && track.pose === 'tuck' && Math.abs(turns + 1) < 1e-5,
  'lolos: satu putaran mundur',
  ((spin * 180) / Math.PI).toFixed(2) + '°'
);
check(
  error < 1e-5 && pathError < 0.12,
  'lolos: tulang dan pinggul mengikuti rekaman 1× Tekuk',
  error.toFixed(5) + ' rad, ' + pathError.toFixed(3) + ' m'
);
check(
  Math.abs(track.meta.L0 - 27.665946) < 1e-5 &&
    Math.abs(track.meta.tWater - track.meta.tOff - 1.514) < 1e-6 &&
    Math.abs(Math.hypot(entry[12], entry[13]) - 16.826) < 0.03,
  'lolos: momentum awal, waktu terbang dan laju masuk air dari simulasi'
);
const water = waterEntry(new Vector3(), new Vector3(0, entry[13], entry[12]));
water.update(0);
check(!water.group.visible, 'lolos: tidak ada percikan sebelum sepatu masuk air');
water.update(0.22);
const spray = water.group.children.find((x) => 'instanceMatrix' in x) as import('three').InstancedMesh;
const positions = spray.instanceMatrix.array.slice();
water.update(0.42);
water.update(0.22);
check(
  spray.count > 0 &&
    positions
      .slice(0, spray.count * 16)
      .every((x, i) => Number.isFinite(x) && x === spray.instanceMatrix.array[i] && (i % 16 !== 13 || x >= 0)),
  'lolos: percikan di atas air identik saat diputar mundur'
);
check(sergeant.part('RF', OFF).distanceTo(sergeant.part('RF', FLICK)) < 0.03, 'lolos: sersan masih menahan papan');
// LF dan RF adalah sendi pergelangan. Kontak pertama saat jinjit ada di ujung sepatu.
const rig = new RagdollSim();
for (const side of [0, 1]) {
  const sole = (t: number) => jack.bones(t)[7 + side * 6][2].applyMatrix4(jack.space!(t)).y - rig.pts[9 + side].r;
  check(
    sole(IMPACT - 1) > WATER + 0.2 && Math.abs(sole(IMPACT) - WATER) < 0.002 && sole(IMPACT + 1) < WATER && jack.part('head', IMPACT).y > WATER + 1,
    'lolos: ujung sepatu masuk air lebih dulu ' + (side ? 'kanan' : 'kiri'),
    (sole(IMPACT) - WATER).toFixed(4) + ' m'
  );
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
