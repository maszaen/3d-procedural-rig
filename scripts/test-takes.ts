/** Rekaman gerak untuk film: lari kuda yang tiba tepat waktu, dan gerak badan di tempat yang ikut bergerak. */
import * as T from 'three';
import { HorseModel } from '../src/sim/horseModel';
import { packPose, poseTake } from '../src/sim/poseTake';
import { chasePace, hoofBeats, hoofDust, packRide, recordRide, ridePlayer, unpackRide } from '../src/sim/rideTake';
import { mulberry32 } from '../src/sim/mathx';
import { Terrain } from '../src/sim/terrain';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};

/* Kuda menunggu, mengejar sasaran yang melaju 8 m/s, menyamainya tepat di detik ke-9, ikut dua detik, lalu mengerem. */
const FPS = 24, MEET = 64, pace = chasePace({ go: 1, at: 9, distance: MEET, join: 8 }), target = (t: number) => (t < 9 ? pace(t) : MEET + 8 * (t - 9));
const model = new HorseModel(), frames = recordRide(model, new Terrain(), { fps: FPS, start: { x: 0, z: 0, heading: 0 }, route: (d) => ({ x: 1.5 * Math.sin(d / 14), z: d }), progress: target, go: 1, stop: 11, end: 14 });
const at = (t: number) => frames[Math.round(t * FPS)], late = at(9).horse.z - MEET;
check(frames.length === 14 * FPS + 1 && at(0.9).speed < 0.05, 'menunggu sampai waktunya');
check(Math.abs(late) < 0.8 && Math.abs(at(9.5).speed - 8) < 0.8, 'menyusul tepat waktu dan melaju sama dengan yang dikejar', `${(late * 100).toFixed(0)} cm, ${at(9.5).speed.toFixed(1)} m/s`);
check(frames[frames.length - 1].speed < 0.1 && frames[frames.length - 1].horse.z > at(11).horse.z + 1, 'mengerem sampai berhenti', `${(frames[frames.length - 1].horse.z - at(11).horse.z).toFixed(1)} m`);

/* Disimpan ringkas lalu dibuka lagi: selisihnya di bawah sepersepuluh milimeter. */
const rows = JSON.parse(JSON.stringify(packRide(frames))) as number[][], ride = unpackRide(rows);
const off = Math.max(...ride.map((r, i) => Math.max(r.rider.hand[1].distanceTo(frames[i].rider.hand[1]), Math.abs(r.horse.x - frames[i].horse.x), Math.abs(r.horse.hooves[2].y - frames[i].horse.hooves[2].y))));
check(off < 1e-4, 'rekaman ringkasnya sama dengan aslinya', `${(off * 1000).toFixed(3)} mm`);
const play = ridePlayer(ride), mid = play(150.5).horse.z, lo = ride[150].horse.z, hi = ride[151].horse.z;
check(mid > lo && mid < hi && play(1e6).horse.z === ride[ride.length - 1].horse.z, 'diputar halus di antara dua bingkai');
const beats = hoofBeats(ride), run = beats.filter((b) => b.f > 6 * FPS && b.f < 9 * FPS), dust = hoofDust(ride, FPS, mulberry32(3));
check(run.length > 14 && new Set(run.map((b) => b.leg)).size === 4 && dust.length > 40 && dust.every((d) => Number.isFinite(d.vx + d.x)), 'derap dan debu dari kuku yang menapak', `${run.length} tapak dalam tiga detik, ${dust.length} kepulan`);

/* Pose penunggang disimpan terhadap satu tempat, lalu diputar di tempat yang sudah pindah dan berputar. */
const first = ride.slice(100, 140), home = { x: 2, z: 30, yaw: 0.4 }, moved = { x: -5, z: 8, yaw: 2 }, take = poseTake({ from_: 100, rows: first.map((r) => packPose(r.rider, home)) }, FPS, () => moved);
const turn = new T.Matrix4().makeRotationY(moved.yaw - home.yaw), shift = (p: T.Vector3) => p.clone().sub(new T.Vector3(home.x, 0, home.z)).applyMatrix4(turn).add(new T.Vector3(moved.x, 0, moved.z));
let gap = 0;
first.forEach((r, i) => { const p = take.at((100 + i) / FPS); for (const [a, b] of [[p.pelvis, r.rider.pelvis], [p.hand[0], r.rider.hand[0]], [p.ankle[1], r.rider.ankle[1]], [p.toe[0], r.rider.toe[0]], [p.headC, r.rider.headC]]) gap = Math.max(gap, a.distanceTo(shift(b))); });
check(gap < 0.006 && take.from === 100 / FPS && Math.abs(take.to - 139 / FPS) < 1e-9, 'gerak badan ikut tempatnya', `selisih ${(gap * 1000).toFixed(1)} mm`);
process.exit(bad ? 1 : 0);
