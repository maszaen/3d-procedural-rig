/** Kamera drone: rasa terbangnya, bantuannya, dan klip rekamannya.
 *  npm test drone */
import assert from 'node:assert/strict';
import { Drone, DRONE_PRESETS, IDLE, NO_GUIDE, presetOf, type DroneGuide, type DroneInput, type DronePresetId, type DroneWorld } from '../src/sim/drone';
import { carve, joinTake, retimeTake, smoothPath, takeLast, takePose, takeToKeys, takeVelocity, windAt, type CameraTake } from '../src/studio/cameraTake';
import { evaluateActiveShot, evaluateSingleCamera, fromProject, setLiveCamera } from '../src/studio/cameraEval';
import { createDefaultCamera, makeCurve, type RigmoCinematography } from '../src/studio/rigmoFormat';

type V3 = [number, number, number];
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rows: string[] = [];
const fresh = (eye: V3 = [0, 10, 0], pan = 0) => new Drone({ eye: [...eye], tilt: 0, pan, lean: 0 });
/** Terbang `sec` detik pada `fps`. `each` dipanggil tiap gambar. */
function fly(d: Drone, sec: number, input: Partial<DroneInput>, preset: DronePresetId = 'normal', guide: DroneGuide | ((t: number) => DroneGuide) = NO_GUIDE, world: DroneWorld | null = null, fps = 60, each?: (t: number) => void) {
  for (let k = 1; k <= Math.round(sec * fps); k++) {
    d.step(1 / fps, { ...IDLE, ...input }, DRONE_PRESETS[preset].tune, typeof guide === 'function' ? guide(k / fps) : guide, world);
    each?.(k / fps);
  }
}

/* ── tenaga dan rem ── */
for (const id of ['cine', 'normal', 'sport'] as const) {
  const { tune } = DRONE_PRESETS[id], d = fresh();
  let peak = 0, reach = 0, jerk = 0, wasV = 0, wasA = 0;
  fly(d, 8, { forward: 1 }, id, NO_GUIDE, null, 120, (t) => {
    const v = d.velocity[2], a = (v - wasV) * 120;
    jerk = Math.max(jerk, Math.abs(a - wasA) * 120);
    [wasV, wasA] = [v, a];
    peak = Math.max(peak, v);
    if (!reach && v > tune.topSpeed * 0.95) reach = t;
  });
  assert.ok(Math.abs(d.velocity[2] - tune.topSpeed) < tune.topSpeed * 0.02, `${id}: sampai di Top Speed`);
  assert.ok(peak < tune.topSpeed * 1.01, `${id}: tidak melewatinya`);
  assert.ok(Math.abs(d.pose.eye[0]) < 1e-6 && Math.abs(d.pose.eye[1] - 10) < 1e-6, `${id}: lurus`);
  const from = d.pose.eye[2];
  let still = 0;
  fly(d, 20, {}, id, NO_GUIDE, null, 60, (t) => { if (!still && d.speed < 0.05) still = t; });
  assert.equal(d.speed, 0, `${id}: dilepas berarti berhenti, bukan melayang selamanya`);
  rows.push(`${id.padEnd(6)} ${String(tune.topSpeed).padStart(3)} m/s dalam ${reach.toFixed(1)} dtk, sentakan ${jerk.toFixed(0)} m/s³, berhenti ${still.toFixed(1)} dtk sejauh ${(d.pose.eye[2] - from).toFixed(1)} m`);
}
/* Komputer lambat dan cepat menghasilkan penerbangan yang sama. */
const ends = [15, 24, 60, 144].map((fps) => { const d = fresh(); fly(d, 4, { forward: 1, turn: 0.5 }, 'normal', NO_GUIDE, null, fps); fly(d, 12, {}, 'normal', NO_GUIDE, null, fps); return d.pose.eye; });
assert.ok(ends.every((e) => far(e, ends[3]) < 0.12), `sama di laju gambar berapa pun: ${ends.map((e) => far(e, ends[3]).toFixed(3))}`);

/* Layar 144 Hz: tiap gambar maju sama jauhnya, tidak tersendat karena langkah hitungannya. */
{
  const d = fresh();
  fly(d, 5, { forward: 1 }, 'normal', NO_GUIDE, null, 144);
  const steps: number[] = [];
  for (let i = 0, was = d.view.eye[2]; i < 60; i++) { d.step(1 / 144, { ...IDLE, forward: 1 }, DRONE_PRESETS.normal.tune); steps.push(d.view.eye[2] - was); was = d.view.eye[2]; }
  assert.ok(Math.max(...steps) - Math.min(...steps) < 0.002, `gerak rata di 144 Hz: ${Math.min(...steps).toFixed(4)} sampai ${Math.max(...steps).toFixed(4)} m`);
}

/* ── arah ── */
{
  const d = fresh();
  let fastest = 0, was = 0, bump = 0, rate = 0;
  fly(d, 3, { turn: 1 }, 'normal', NO_GUIDE, null, 120, () => { const r = (d.pose.pan - was) * 120; fastest = Math.max(fastest, Math.abs(r)); bump = Math.max(bump, Math.abs(r - rate)); [was, rate] = [d.pose.pan, r]; });
  assert.ok(d.pose.pan < -200, 'stik ke kanan berputar ke kanan');
  assert.ok(fastest <= 85.5 && bump < 12, `kecepatan belok dibatasi dan mulai dengan halus: ${fastest.toFixed(1)}°/s, loncatan ${bump.toFixed(1)}`);
  const at = d.pose.pan;
  fly(d, 2, {}, 'normal');
  assert.ok(Math.abs(d.pose.pan - at) < 85 * 0.5, 'berhenti berputar tidak lama setelah dilepas');
  const flick = fresh();
  flick.look(400, 0);
  fly(flick, 3, {}, 'normal');
  assert.ok(flick.pose.pan > -60 && flick.pose.pan < -10, `sentakan mouse tidak ditabung: ${flick.pose.pan.toFixed(0)}°`);
  const down = fresh();
  fly(down, 6, { tilt: -1 }, 'sport');
  assert.ok(down.pose.tilt >= -89.5 && down.pose.tilt < -89, 'gimbal berhenti tegak lurus ke bawah');
  const arc = fresh();
  fly(arc, 4, { forward: 1, turn: 0.4 }, 'normal');
  assert.ok(arc.pose.lean > 3, `belok kanan miring ke kanan: ${arc.pose.lean.toFixed(1)}°`);
  const [vx, , vz] = arc.velocity, face = Math.atan2(vx, vz) * 180 / Math.PI;
  assert.ok(Math.abs(((face - arc.pose.pan + 540) % 360) - 180) < 1, 'maju selalu ke arah hadapnya');
}

/* ── bantuan ── */
const pole: V3 = [30, 2, 30], look = (d: Drone, at: V3) => {
  const dx = at[0] - d.pose.eye[0], dz = at[2] - d.pose.eye[2], pan = Math.atan2(dx, dz) * 180 / Math.PI;
  return Math.hypot(((pan - d.pose.pan + 900) % 360) - 180, Math.atan2(at[1] - d.pose.eye[1], Math.hypot(dx, dz)) * 180 / Math.PI - d.pose.tilt);
}, flat = (d: Drone, at: V3) => Math.hypot(at[0] - d.pose.eye[0], at[2] - d.pose.eye[2]);
{
  const d = fresh(), guide: DroneGuide = { assist: 'aim', subject: { id: 'tiang', at: pole, heading: 0 }, orbitSpeed: 0, turnWith: false };
  let whip = 0, was = d.pose.pan;
  fly(d, 2.5, {}, 'normal', guide, null, 120, () => { whip = Math.max(whip, Math.abs(d.pose.pan - was) * 120); was = d.pose.pan; });
  assert.ok(look(d, pole) < 0.2 && whip < 90, `Aim Lock menoleh pelan lalu mengunci: ${look(d, pole).toFixed(2)}°, ${whip.toFixed(0)}°/s`);
  const r = flat(d, pole);
  let off = 0;
  fly(d, 12, { right: 1 }, 'normal', guide, null, 60, (t) => { if (t > 1) off = Math.max(off, look(d, pole)); });
  assert.ok(Math.abs(flat(d, pole) - r) < 0.05 && off < 8, `menyamping memutari subjek pada jarak yang sama, bidikannya ikut: ${(flat(d, pole) - r).toFixed(3)} m, ${off.toFixed(1)}°`);
  d.look(10, 0);
  fly(d, 3, {}, 'normal', guide);
  assert.ok(Math.abs(look(d, pole) - 10) < 0.3, 'mouse menggeser letak subjek di bingkai');
  fly(d, 20, { forward: 1 }, 'sport', guide);
  assert.ok(flat(d, pole) >= 1.15, 'maju tidak menembus subjeknya');
}
{
  const d = fresh([20, 12, 0], 90), guide: DroneGuide = { assist: 'orbit', subject: { id: 'tiang', at: pole, heading: 0 }, orbitSpeed: 20, turnWith: false }, r = flat(d, pole);
  const ang = () => Math.atan2(d.pose.eye[0] - pole[0], d.pose.eye[2] - pole[2]) * 180 / Math.PI;
  fly(d, 4, {}, 'normal', guide);
  const a = ang();
  fly(d, 5, {}, 'normal', guide);
  const turned = Math.abs(((ang() - a + 540) % 360) - 180);
  assert.ok(Math.abs(turned - 100) < 3 && Math.abs(flat(d, pole) - r) < 0.05, `Orbit 20°/s: ${turned.toFixed(1)}° dalam 5 dtk, jarak tetap`);
}
for (const turnWith of [false, true]) {
  const d = fresh([0, 6, -15]), at = (t: number): V3 => [t < 8 ? 10 * t : 80, 0, 0], heading = (t: number) => (t < 3 ? 90 : Math.min(180, 90 + (t - 3) * 30));
  let lag = 0;
  fly(d, 14, {}, 'normal', (t) => ({ assist: 'follow', subject: { id: 'truk', at: at(t), heading: heading(t) }, orbitSpeed: 0, turnWith }), null, 60, (t) => { if (!turnWith) lag = Math.max(lag, Math.abs(d.pose.eye[0] - at(t)[0])); });
  const o: V3 = [d.pose.eye[0] - 80, d.pose.eye[1], d.pose.eye[2]];
  assert.ok(turnWith ? far(o, [-15, 6, 0]) < 0.6 : far(o, [0, 6, -15]) < 0.25 && lag < 4, `Follow terbawa truk${turnWith ? ' dan ikut berbelok' : ''}: ${o.map((v) => v.toFixed(1))}, tertinggal ${lag.toFixed(1)} m`);
}
{
  // Berganti subjek tidak menyeret drone ke benda yang baru.
  const d = fresh([0, 6, -15]), g = (id: string, at: V3): DroneGuide => ({ assist: 'follow', subject: { id, at, heading: 0 }, orbitSpeed: 0, turnWith: false });
  fly(d, 2, {}, 'normal', g('a', [0, 0, 0]));
  fly(d, 3, {}, 'normal', g('b', [60, 0, 40]));
  assert.ok(far(d.pose.eye, [0, 6, -15]) < 0.05);
}

/* ── tanah dan tembok ── */
{
  const world: DroneWorld = { floor: (x) => Math.max(0, x * 0.4), clear: (at, dir, max) => (dir[2] > 1e-6 ? Math.min(max, Math.max(0, (20 - at[2]) / dir[2])) : max) };
  const d = fresh([-5, 3, 0], 35);
  let deep = -99, close = 99;
  fly(d, 6, { forward: 1 }, 'sport', NO_GUIDE, world, 60, () => { deep = Math.max(deep, world.floor(d.pose.eye[0], 0, 0) - d.pose.eye[1]); close = Math.min(close, 20 - d.pose.eye[2]); });
  assert.ok(close > 0.55, `tidak menembus tembok: ${close.toFixed(2)} m`);
  assert.ok(deep < -0.45 && d.pose.eye[0] > 20, `menyusuri tembok dan naik mengikuti tanah: ${d.pose.eye.map((v) => v.toFixed(1))}`);
}
assert.equal(presetOf(DRONE_PRESETS.sport.tune), 'sport');
assert.equal(presetOf({ ...DRONE_PRESETS.sport.tune, bank: 71 }), null);

/* ── klip rekaman ── */
const record = (sec: number): number[] => {
  const d = fresh([0, 5, 0]), path: number[] = [], put = () => path.push(...d.pose.eye, d.pose.tilt, d.pose.pan, d.pose.lean);
  put();
  for (let f = 1; f <= sec * 24; f++) { d.step(1 / 24, { ...IDLE, forward: 1, turn: Math.sin(f / 30) * 0.7, up: f % 90 < 30 ? 0.5 : 0, tilt: Math.sin(f / 41) * 0.4 }, DRONE_PRESETS.normal.tune); put(); }
  return path;
};
const take = (f0: number, path: number[], more: Partial<CameraTake> = {}): CameraTake => ({ id: 'terbang', name: 'Flight 1', f0, inF: 0, outF: path.length / 6 - 1, path, smooth: 0, bank: 100, wind: 0, ...more });
const path = record(12), raw = take(100, path);
for (const f of [100, 137, 388]) assert.ok(far(takePose(raw, f).eye, path.slice((f - 100) * 6, (f - 100) * 6 + 3) as V3) < 1e-9, 'tanpa kehalusan: persis seperti yang diterbangkan');
assert.equal(takeLast(raw), 388);
assert.ok(far(takePose(raw, 200.5).eye, takePose(raw, 200).eye.map((v, i) => (v + takePose(raw, 201).eye[i]) / 2) as V3) < 0.02);
// Tangan yang gemetar (goyangan cepat 5 cm) hilang, gerakan besarnya tetap, dan ujungnya tidak bergeser.
const shaky = path.map((v, i) => v + 0.05 * Math.sin(i * 12.9898)), soft = smoothPath(shaky, 60), rough = (p: ArrayLike<number>) => { let s = 0; for (let i = 6; i < p.length - 6; i++) s += Math.abs(p[i - 6] - 2 * p[i] + p[i + 6]); return s; };
const drift = Math.max(...Array.from({ length: path.length / 6 }, (_, f) => far([soft[f * 6], soft[f * 6 + 1], soft[f * 6 + 2]], path.slice(f * 6, f * 6 + 3) as V3)));
assert.ok(rough(soft) < rough(shaky) * 0.2 && drift < 2, `dihaluskan: sisa gemetar ${(100 * rough(soft) / rough(shaky)).toFixed(0)}%, bergeser paling jauh ${drift.toFixed(2)} m`);
assert.ok([0, 1, 2, 3, 4, 5].every((c) => Math.abs(soft[c] - shaky[c]) < 1e-9 && Math.abs(soft[path.length - 6 + c] - shaky[path.length - 6 + c]) < 1e-9), 'kedua ujungnya tetap');
assert.deepEqual(windAt('a', 3.2, 50), windAt('a', 3.2, 50));
assert.ok(far(takePose({ ...raw, wind: 80 }, 200).eye, takePose(raw, 200).eye) > 0.01);

/* Klip di antara key: tanpa lompatan di kedua ujungnya. Kamera tanpa key diam di ujung klip. */
const cam = createDefaultCamera('d1', 'Drone 1', '#fff', [0, 0, 0], [0, 0, 10]), eye = (f: number) => evaluateSingleCamera(cam, f, '16:9').rawEye, aim = (f: number) => evaluateSingleCamera(cam, f, '16:9').rot;
cam.takes = [raw];
assert.ok(far(eye(40), eye(100)) < 1e-9 && far(eye(700), eye(388)) < 1e-9);
const start = takePose(raw, 100), last = takePose(raw, 388);
cam.positionKeys = [{ id: 'p0', frame: 20, eye: [-9, 5, -9], curve: makeCurve('cubicInOut') }, { id: 'p1', frame: 200, eye: [999, 0, 0], curve: makeCurve('linear') }, { id: 'p2', frame: 450, eye: [3, 30, 3], curve: makeCurve('linear') }];
cam.aimKeys = [{ id: 'a0', frame: 430, aimMode: 'rotation', target: [0, 0, 0], rot: [-30, 40, 0], curve: makeCurve('linear') }];
assert.ok(far(eye(20), [-9, 5, -9]) < 1e-9 && far(eye(450), [3, 30, 3]) < 1e-9, 'di luar klip kembali ke key');
assert.ok(far(eye(200), takePose(raw, 200).eye) < 1e-9, 'key di dalam klip diam');
for (const f of [100, 388]) assert.ok(far(eye(f - 0.01), eye(f + 0.01)) < 0.02 && far(aim(f - 0.01), aim(f + 0.01)) < 0.05, `sambungan di frame ${f}`);
assert.ok(far(eye(99.99), start.eye) < 0.01 && Math.abs(aim(430)[0] + 30) < 1e-6 && Math.abs(aim(388)[1] - last.rot[1]) < 1e-6);
raw.aimByKeys = true;
assert.ok(far(aim(200), [-30, 40, 0]) < 1e-6 && far(eye(200), takePose(raw, 200).eye) < 1e-9, 'arah dari baris Aim, posisi dari rekaman');
delete raw.aimByKeys;

/* Potong, sambung, dan slow-mo. */
let n = 0;
const cut = carve([raw], 200, 260, () => `baru${n++}`);
assert.deepEqual(cut.map((t) => [t.f0, takeLast(t)]), [[100, 199], [261, 388]]);
assert.ok(far(takePose(cut[1], 300).eye, takePose(raw, 300).eye) < 1e-9 && cut[0].id !== cut[1].id);
assert.deepEqual(carve([raw], 90, 400, () => 'x'), []);
const again = { ...raw, smooth: 40, offset: [1, 2, 3] as V3 }, go = takePose(again, 250), next = joinTake(again, 250, [...go.eye, go.rot[0], go.rot[1] + 360, 0, go.eye[0] + 0.5, go.eye[1], go.eye[2], go.rot[0], go.rot[1] + 361, 0]);
assert.equal(takeLast(next), 251);
assert.ok(far(takePose({ ...next, smooth: 0 }, 249).eye, takePose(again, 249).eye) < 0.002 && far(takePose({ ...next, smooth: 0 }, 250).eye, go.eye) < 0.002, 'terbang ulang dari tengah menyambung');
assert.ok(Math.abs(takePose({ ...next, smooth: 0 }, 250).rot[1] - takePose({ ...next, smooth: 0 }, 249).rot[1]) < 5, 'putarannya tidak terlilit 360°');
const pushed = structuredClone(raw);
retimeTake(pushed, (f) => f + 48, (f) => f - 48);
assert.deepEqual([pushed.f0, pushed.path.length], [148, raw.path.length]);
const slowed = structuredClone(raw);
retimeTake(slowed, (f) => 100 + (f - 100) * 2, (f) => 100 + (f - 100) / 2);
assert.ok(takeLast(slowed) === 676 && far(takePose(slowed, 300).eye, takePose(raw, 200).eye) < 0.002, 'slow-mo memanjangkan penerbangannya');

/* Menjadi key: sedikit, dan gerakannya sama. */
const keys = takeToKeys({ ...raw, smooth: 30 }, (k) => `${k}${n++}`), made = { ...createDefaultCamera('k', 'k', '#fff'), ...keys };
let miss = 0, turn = 0;
for (let f = 100; f <= 388; f++) { const a = evaluateSingleCamera(made, f, '16:9'), b = takePose({ ...raw, smooth: 30 }, f); miss = Math.max(miss, far(a.rawEye, b.eye)); turn = Math.max(turn, Math.abs(((a.rot[1] - b.rot[1] + 540) % 360) - 180), Math.abs(a.rot[0] - b.rot[0])); }
assert.ok(miss < 0.35 && turn < 0.6 && keys.positionKeys.length < 60, `${keys.positionKeys.length} key posisi, ${keys.aimKeys.length} key arah, meleset ${miss.toFixed(2)} m dan ${turn.toFixed(2)}°`);
rows.push(`klip 12 dtk = ${path.length / 6} sampel. Jadi key: ${keys.positionKeys.length} posisi + ${keys.aimKeys.length} arah, meleset paling jauh ${miss.toFixed(2)} m dan ${turn.toFixed(2)}°`);
assert.ok(Math.hypot(...takeVelocity(raw, 250)) > 10);

/* Yang sedang diterbangkan selalu yang terlihat. */
const film = { aspect: '16:9', cameras: [createDefaultCamera('lain', 'Lain', '#fff'), cam], cuts: [{ id: 'c', frame: 0, cameraId: 'lain', label: '' }] } as unknown as RigmoCinematography;
assert.equal(evaluateActiveShot(film, 10).cameraId, 'lain');
setLiveCamera({ id: 'd1', eye: [1, 2, 3], rot: [-10, 20, 5] });
const now = evaluateActiveShot(film, 10);
assert.ok(now.cameraId === 'd1' && far(now.rawEye, [1, 2, 3]) < 1e-9 && far(now.rot, [-10, 20, 5]) < 1e-9 && Math.abs(now.roll - 5) < 1e-9);
assert.equal(fromProject(() => evaluateActiveShot(film, 10).cameraId), 'lain', 'hitungan yang disimpan memakai isi project');
assert.equal(evaluateActiveShot(film, 10).cameraId, 'd1');
setLiveCamera(null);
console.log(`ok   drone\n${rows.map((r) => `      ${r}`).join('\n')}`);
