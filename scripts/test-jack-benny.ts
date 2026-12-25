/** Jack & Benny · Kuncinya!: aturan film akting (src/studio/acting/rules.ts) dan yang khusus film ini: jeruji, kamera panjang,
 *  dan data scene yang mutakhir. npm test jack-benny */
import { readFileSync, statSync } from 'node:fs';
import * as T from 'three';
import { F, ORIGIN, onWagon, show, stage } from '../projects/jack_benny/skrip/kunci/panggung';
import '../projects/jack_benny/skrip/kunci/set';
import { JAIL } from '../src/assets/jailWagon';
import { filmRules } from '../src/studio/acting/rules';
import { evaluateSingleCamera } from '../src/studio/cameraEval';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};

for (const [ok, name, detail] of filmRules(stage, {
  still: ['walt'], calm: ['lega', 'lempar pai', 'ide karet', 'terkepung'], aside: ['w_kikik', 'c_kikik', 'b_nyam'], heroes: ['jack', 'benny'],
})) check(ok, name, detail);

/* Kepala tidak lewat jeruji belakang selagi badannya di dalam kandang. */
const pierced: string[] = [], local = (p: T.Vector3, t: number) => p.applyMatrix4(onWagon(t).invert());
for (const h of Object.values(stage.people)) for (let t = 0; t < show.length && h.id !== 'walt'; t++) {
  if (Math.abs(h.body.ch.x.goal(t)) > 6) continue;
  const hip = local(h.part('pelvis', t), t), head = local(h.part('head', t), t);
  if (Math.abs(hip.z) < JAIL.side && hip.x > JAIL.back + 0.25 && hip.x < JAIL.front && hip.y > F && head.x < JAIL.back + 0.02 * h.home.scale) pierced.push(`${h.id} ${show.shotAt(t).name} ${t}`);
}
check(!pierced.length, 'tidak ada kepala yang menembus jeruji belakang', pierced.slice(0, 5).join(', '));

/* Kamera: gambar panjang yang berputar dan zoom, bukan potongan pendek. Kamera Studio mengikuti naskahnya sampai frame terakhir. */
const scene = JSON.parse(readFileSync('projects/jack_benny/scenes/jb_01_kunci.json', 'utf8')), { cuts, cameras } = scene.cinematography, perCut = show.film24 / 24 / cuts.length;
check(cuts.length === show.takes.length && perCut > 15, `${cuts.length} gambar untuk ${show.shots.length} adegan`, `rata-rata ${perCut.toFixed(0)} detik tanpa potongan`);
let drift = { m: 0, f: 0 }, tail = { m: 0, f: 0 };
cuts.forEach((c: { frame: number; cameraId: string }, i: number) => {
  const cam = { ...cameras.find((q: { id: string }) => q.id === c.cameraId), shake: 0 }, to = cuts[i + 1]?.frame ?? scene.duration;
  for (let f = c.frame; f < to; f++) {
    const e = evaluateSingleCamera(cam, f, '16:9'), k = show.camera(show.script(f), i), m = Math.hypot(...e.eye.map((v: number, j: number) => v - ORIGIN[j] - k.eye[j]));
    if (m > drift.m) drift = { m, f };
    if (f === to - 1 && m > tail.m) tail = { m, f };
  }
});
check(drift.m < 0.9 && tail.m < 0.3, 'kamera Studio mengikuti naskahnya', `paling jauh ${(drift.m * 100).toFixed(0)} cm di frame ${drift.f}, di ujung gambar ${(tail.m * 100).toFixed(0)} cm`);

/* Data scene dan suaranya mutakhir. */
check(scene.duration === show.film24, 'panjang scene sama dengan kodenya', `${scene.duration} dan ${show.film24} frame`);
check(statSync('projects/jack_benny/media/the-key.mp3').size / (192000 / 8) > show.film24 / 24 - 2 && stage.cues.length > 600, `${show.shots.length} adegan, ${stage.cues.length} bunyi, suara sepanjang film`);
process.exit(bad ? 1 : 0);
