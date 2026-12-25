/**
 * Kunci · pasar di sekeliling kereta: lapak, bendera, dan warga yang sibuk dengan urusannya sendiri sepanjang film.
 * Semuanya berjalan terus menurut jam film, jadi di shot mana pun latarnya hidup. Musiknya sepuluh frame per ketukan.
 */
import * as T from 'three';
import { balloons, banjo, bird, broom, bunting, fruit, handFan, ladder, laundry, marketStall, seesaw, strawBale, type Fruit } from 'rigmo/assets/fair';
import { crate } from 'rigmo/assets/handProps';
import { henModel } from 'rigmo/assets/hen';
import { hoop, parasol } from 'rigmo/assets/slapstick';
import { Toy, toon, type P3 } from 'rigmo/assets/toy';
import { waterBarrel } from 'rigmo/assets/westProps';
import { Hen } from 'rigmo/sim/acting/hen';
import { Human, type V3 } from 'rigmo/sim/acting/human';
import { StickmanView } from 'rigmo/sim/view';
import { CAST, type Look } from 'rigmo/studio/cast';
import { Wardrobe } from 'rigmo/studio/models';
import { ORIGIN, bursts, cues, onGround, prop, show, v, world } from './panggung';
import { run, type Way } from './lari';
import { sellers } from './sela';

const A = -24, Z = show.length + 30, BEAT = 10, TAU = Math.PI * 2;
export const extras: Array<{ h: Human; look: Look }> = [];
const birds2: Hen[] = [];
const ropes2: Array<{ a: (t: number) => T.Vector3; b: (t: number) => T.Vector3; swing: (t: number) => number }> = [];
const who = (id: string, base: string, over: Partial<Look>, x: number, z: number, yaw: number, scale: number, seed: number, y = 0) => {
  const h = new Human(id, { x, y, z, yaw, scale, seed, space: onGround });
  extras.push({ h, look: { ...CAST.find((c) => c.id === base)!, ...over, scale } });
  return h;
};
const wave = (t: number, period: number, phase = 0) => Math.sin((t / period + phase) * TAU);
/** Wajah berganti-ganti sepanjang film. */
const moods = (h: Human, list: string[], every = 34, at = 0) => { for (let t = A + at, i = 0; t < Z; t += every * (0.75 + 0.5 * ((i * 0.37) % 1)), i++) h.look(t, list[i % list.length], 2.5); return h; };
/** Rumus dari frame film, sepanjang film. */
const always = (h: Human, key: Parameters<Human['layer']>[0], fn: (t: number) => number, set = false) => h.layer(key, A, Z, (t) => fn(t + A), { in: 0, out: 0, set });
/** Bunyi keras di kereta: yang dekat menoleh sebentar, lalu kembali ke urusannya. */
const LOUD = cues.filter((c) => ['gong', 'tabrakan', 'banting', 'petok perang', 'gerombolan', 'jerit'].includes(c.name)).map((c) => c.t).sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 50);
const nosy = (h: Human, late: number, faces = ['sadar.1', 'bingung.1', 'tawa.2']) => { LOUD.forEach((t, i) => { h.gaze(t + late, [0.3, 1.9, 0], 0.75, 2).look(t + late, faces[i % faces.length], 2).kick(t + late, 'hsq', 0.08, 5, 4).gaze(t + late + 26, null); }); return h; };
const facing = (yaw: number): [T.Vector3, T.Vector3] => { const a = (yaw * Math.PI) / 180; return [v(Math.sin(a), 0, Math.cos(a)), v(Math.cos(a), 0, -Math.sin(a))]; };
const loop = (pts: V3[]) => { const c = new T.CatmullRomCurve3(pts.map((p) => v(...p)), true, 'catmullrom', 0.35), L = c.getLength(); return { L, at: (d: number): [number, number] => { const p = c.getPointAt((((d / L) % 1) + 1) % 1); return [p.x, p.z]; } }; };

/* ───────── Penjual jeruk main sulap tiga jeruk, pembelinya bertepuk tangan ───────── */
{
  const J = who('pasar_jeruk', 'btr_ellis', { shirt: '#4f9d6b', trim: '#e9d9b0' }, -1.75, -4.75, 8, 1.02, 21);
  J.pose(A, { A: [0.05, -0.46, 0.56], hip: 0.95, stance: 0.13 }, 1, 'cut').gaze(A, (t) => v(-1.75 + 0.15 * wave(t, 24), 2.35 + 0.12 * wave(t, 12), -4.3), 0.5, 1);
  always(J, 'ly', (t) => 0.11 * wave(t, 16)); always(J, 'ry', (t) => 0.11 * wave(t, 16, 0.5)); always(J, 'hip', (t) => 0.02 * wave(t, 16, 0.2)); always(J, 'hr', (t) => 7 * wave(t, 24)); moods(J, ['ngeden.3', 'senang.1', 'ngeden.3', 'senang.2', 'kagum.1'], 40);
  const [fw, left] = facing(8);
  for (let k = 0; k < 3; k++) prop(() => fruit('orange', 0.062), (t) => {
    const p = t / 24 + (k * 2) / 3, s = Math.floor(p) % 2 ? 1 : -1, u = p - Math.floor(p), f = Math.min(1, u / 0.7), x = u < 0.7 ? s * (-0.2 + 0.4 * f) : s * (0.2 + 0.03 * Math.sin((u - 0.7) * 10)), y = 1.12 + (u < 0.7 ? 4 * 0.92 * f * (1 - f) : -0.05 * Math.sin(((u - 0.7) / 0.3) * Math.PI));
    return { p: world(v(-1.75, y, -4.75).addScaledVector(fw, 0.4).addScaledVector(left, x), 0), e: [t * 0.2, 0, 0] };
  });
  const C = nosy(who('pasar_pembeli', 'ww_lizzie', { shirt: '#4f86c6', trim: '#f2d27a', pants: '#4f86c6' }, -2.75, -4.1, 118, 0.95, 22), 3);
  C.pose(A, { A: [0.12, -0.02, 0.56], hip: 0.965 }, 1, 'cut'); always(C, 'lx', (t) => -0.26 * Math.max(0, wave(t, 7))); always(C, 'rx', (t) => -0.26 * Math.max(0, wave(t, 7))); always(C, 'y', (t) => 0.06 * Math.max(0, wave(t, 20))); always(C, 'hr', (t) => 6 * wave(t, 40)); moods(C, ['kagum.2', 'tawa.1', 'senang.3', 'senang.2'], 30, 8);
}
/* ───────── Pemain banjo dan pasangan yang menari ───────── */
{
  const x = 3.7, z = -5.0, yaw = -14, B = who('pasar_banjo', 'btr_murphy', { shirt: '#d9803a', trim: '#3a5f8a' }, x, z, yaw, 1, 23), [fw, left] = facing(yaw);
  B.pose(A, { hip: 0.52, LF: [0.14, -0.62, 0.62], RF: [0.16, -0.62, 0.55], bend: 4, L: [0.3, -0.05, 0.6], R: [-0.05, -0.55, 0.45] }, 1, 'cut'); moods(B, ['senang.1', 'lega.2', 'senang.3', 'tawa.2'], 44);
  always(B, 'rfy', (t) => 0.1 * Math.max(0, wave(t, BEAT))); always(B, 'hp', (t) => 7 * wave(t, BEAT)); always(B, 'hr', (t) => 8 * wave(t, BEAT * 4)); always(B, 'side', (t) => 4 * wave(t, BEAT * 4));
  const hub = v(x, 0.98, z).addScaledVector(fw, 0.3).addScaledVector(left, -0.1); prop(banjo, (t) => ({ p: world(hub.clone().add(v(0, 0.012 * wave(t, BEAT), 0)), 0), e: [0, (yaw * Math.PI) / 180, 0.38 + 0.03 * wave(t, BEAT)] }));
  B.pin('R', A, Z, (t) => hub.clone().addScaledVector(fw, 0.06).add(v(0, 0.06 * wave(t, 5), 0)), { in: 0, out: 0 }).pin('L', A, Z, (t) => hub.clone().addScaledVector(left, 0.42 + 0.07 * wave(t, 37)).add(v(0, 0.17, 0)).addScaledVector(fw, 0.05), { in: 0, out: 0 });
  const pair: Array<[Human, number]> = [[who('pasar_tari_a', 'clara', { shirt: '#e0a63a', trim: '#7d3b5c', pants: '#7d3b5c' }, 2.2, -5.7, 0, 0.95, 24), 0], [who('pasar_tari_b', 'eli', { shirt: '#3f7fc4', trim: '#4a3328' }, 2.2, -5.7, 0, 1, 25), 0.5]];
  for (const [h, o] of pair) {
    const a = (t: number) => (t / (BEAT * 7) + o) * TAU;
    h.pose(A, { hip: 0.94, stance: 0.08, L: [0.42, 0.05, 0.6], R: [0.42, 0.05, 0.6] }, 1, 'cut'); moods(h, o ? ['tawa.1', 'senang.3', 'senang.2'] : ['senang.3', 'cinta.1', 'tawa.2'], 36);
    always(h, 'x', (t) => 2.2 + 0.4 * Math.cos(a(t)), true); always(h, 'z', (t) => -5.7 + 0.4 * Math.sin(a(t)), true); always(h, 'yaw', (t) => -90 - (a(t) * 180) / Math.PI, true); always(h, 'y', (t) => 0.09 * Math.abs(wave(t, BEAT * 2))); always(h, 'hr', (t) => 12 * wave(t, BEAT * 4, o)); always(h, 'ly', (t) => 0.2 * wave(t, BEAT * 4)); always(h, 'ry', (t) => 0.2 * wave(t, BEAT * 4, 0.5));
  }
}
/* ───────── Penjual balon dan anak yang melompat-lompat ───────── */
export const bunch = balloons(11);
export const holder = nosy(who('pasar_balon', 'vance', { shirt: '#3f6fb0', trim: '#e2483d' }, 7.35, -4.85, -28, 1.04, 26), 5, ['bingung.2', 'sadar.3']);
{
  holder.pose(A, { L: [0.18, 0.66, 0.34], R: [0.3, -0.25, 0.5], hip: 0.965 }, 1, 'cut'); always(holder, 'lx', (t) => 0.08 * wave(t, 46)); always(holder, 'rx', (t) => 0.12 * wave(t, 30)); always(holder, 'ry', (t) => 0.1 * wave(t, 15)); always(holder, 'hr', (t) => 6 * wave(t, 60)); moods(holder, ['senang.2', 'teriak.1', 'senang.1', 'polos.2'], 38);
  const K = who('pasar_anak_balon', 'billy', { shirt: '#f0c23c', trim: '#c23b2c', hair: '#3a2720' }, 6.6, -4.5, 60, 0.68, 27); K.pose(A, { R: [0.12, 0.92, 0.25], L: [0.35, 0.2, 0.2], hip: 0.96 }, 1, 'cut').gaze(A, [7.4, 3, -4.8], 0.7, 1); always(K, 'y', (t) => 0.26 * Math.max(0, wave(t, 17)) ** 0.8); always(K, 'hip', (t) => -0.12 * Math.max(0, -wave(t, 17))); always(K, 'ry', (t) => 0.12 * wave(t, 17)); always(K, 'high', () => 0.4); moods(K, ['ngeden.3', 'kagum.1', 'ngeden.1', 'sedih.1'], 26);
}
/* ───────── Tukang sapu ───────── */
{
  const S = nosy(who('pasar_sapu', 'btr_don', { shirt: '#8c5fa8', trim: '#e9d9b0' }, 0.3, -6.7, 10, 0.98, 28), 6), at = (t: number) => 0.4 + 1.3 * wave(t, 420), swing = (t: number) => wave(t, 22);
  S.pose(A, { hip: 0.93, bend: 12, stance: 0.14 }, 1, 'cut'); always(S, 'x', at, true); always(S, 'twist', (t) => 16 * swing(t)); always(S, 'hr', (t) => 5 * wave(t, 44)); moods(S, ['ngeden.1', 'lega.1', 'kesal.1', 'tiup.1'], 42);
  const low = (t: number) => v(at(t) + 0.42 * swing(t), 0.02, -6.22), top = (t: number) => v(at(t) - 0.05 * swing(t), 1.36, -6.5), q = new T.Quaternion();
  S.pin('R', A, Z, (t) => low(t).lerp(top(t), 0.62), { in: 0, out: 0 }).pin('L', A, Z, (t) => low(t).lerp(top(t), 0.9), { in: 0, out: 0 }); prop(broom, (t) => ({ p: world(low(t), 0), q: q.setFromUnitVectors(v(0, 1, 0), top(t).sub(low(t)).normalize()).clone() }));
  for (let t = 6; t < Z; t += 22) bursts.add('puff', t, world(v(at(t) + 0.5, 0.06, -6.1), 0), { n: 2, size: 0.055, speed: 0.4, dir: [0.7, 0.2, 0] });
}
/* ───────── Dua ibu bergosip di balik kipas ───────── */
for (const [id, base, over, x, z, yaw, o, c] of [['pasar_gosip_a', 'bloom_ruth', { shirt: '#c25b8a', pants: '#c25b8a' }, -5.0, -4.3, 74, 0, 0x3f9f8f], ['pasar_gosip_b', 'rosa', { shirt: '#3f8f86', pants: '#3f8f86', trim: '#f5d27a' }, -4.25, -4.35, -66, 0.5, 0xf5b83d]] as const) {
  const h = nosy(who(id, base, over, x, z, yaw, 0.95, 29 + o * 2), 2 + o * 3, ['sadar.2', 'jijik.1', 'sadar.3']); h.pose(A, { R: [-0.02, 0.05, 0.5], L: [0.2, -0.55, 0.3], hip: 0.965, hy: -yaw * 0.35 }, 1, 'cut'); always(h, 'bend', (t) => 7 + 6 * wave(t, 64, o)); always(h, 'hr', (t) => 8 * wave(t, 32, o)); always(h, 'ly', (t) => 0.25 * Math.max(0, wave(t, 26, o))); moods(h, o ? ['tawa.2', 'sadar.3', 'licik.1', 'tawa.1'] : ['licik.4', 'tawa.1', 'selidik.1', 'senang.3'], 32, o * 16);
  prop(() => handFan(c), (t) => ({ p: h.part('R', t).add(v(0, 0.04, 0)), e: [0, (yaw * Math.PI) / 180, 0.42 * wave(t, 6, o)] }));
}
/* ───────── Dua anak menggelindingkan simpai ───────── */
{
  const track = loop([[-8.8, 0, -3.65], [0, 0, -3.6], [8.6, 0, -3.65], [9.6, 0, -6], [7.4, 0, -8.1], [0, 0, -8], [-7.6, 0, -8.1], [-9.6, 0, -6]]);
  for (const [i, over] of [{ shirt: '#e2483d', trim: '#f7e3a0', hair: '#b8743a' }, { shirt: '#59a5d8', trim: '#f7e3a0', hair: '#2e2523', skin: '#c98d66' }].entries()) {
    const d = (t: number) => t * 0.165 + i * 2.1, way: Way = (t) => track.at(d(t)), h = who(`pasar_simpai_${i}`, 'billy', over, ...way(A), 90, i ? 0.66 : 0.72, 33 + i); run(h, A, Z, way, { arms: 'pump', lean: 9 }); moods(h, ['senang.3', 'tawa.1', 'senang.2'], 40, i * 9);
    prop(() => hoop(0.3), (t) => { const [x, z] = track.at(d(t) + 0.75), [x2, z2] = track.at(d(t) + 0.85), g = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.atan2(-(z2 - z), x2 - x)); return { p: world(v(x, 0.315, z), 0), q: g.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.08 * wave(t, 30), 0, -d(t) / 0.3))) }; });
  }
}
/* ───────── Di ujung jalan, belakang gerobak: dua kawan lama bertemu, dan anak yang melompat di antara mereka ───────── */
{
  const C = who('pasar_kawan_a', 'eli', { shirt: '#3f8f86', trim: '#4a3328' }, -11, -1.6, 122, 1.02, 41), D = who('pasar_kawan_b', 'hank', { shirt: '#c25b8a', trim: '#f5d27a' }, -10.2, -2.3, -52, 1, 42);
  C.pose(A, { hip: 0.965, R: [0.2, 0.7, 0.4], L: [0.2, -0.5, 0.4] }, 1, 'cut'); D.pose(A, { hip: 0.96, L: [0.25, 0.1, 0.55], R: [0.25, -0.2, 0.5] }, 1, 'cut');
  always(C, 'rx', (t) => 0.22 * wave(t, 15)); always(C, 'ry', (t) => 0.12 * wave(t, 30)); always(C, 'bend', (t) => 5 + 7 * Math.abs(wave(t, 40))); always(C, 'hr', (t) => 8 * wave(t, 52)); moods(C, ['tawa.1', 'senang.3', 'senang.2'], 34);
  always(D, 'ly', (t) => 0.25 * wave(t, 24)); always(D, 'lz', (t) => 0.2 * wave(t, 24, 0.25)); always(D, 'bend', (t) => 4 + 6 * Math.abs(wave(t, 40, 0.4))); always(D, 'hr', (t) => 9 * wave(t, 46, 0.3)); moods(D, ['senang.2', 'tawa.2', 'sadar.3'], 38, 12);
  const N = who('pasar_anak_lompat', 'billy', { shirt: '#4a8fe0', trim: '#f7e3a0', hair: '#5a3a24' }, -10.5, 2.4, 100, 0.68, 43); N.pose(A, { A: [0.5, 0.35, 0.2], hip: 0.96 }, 1, 'cut'); always(N, 'y', (t) => 0.24 * Math.max(0, wave(t, 16)) ** 0.8); always(N, 'hip', (t) => -0.1 * Math.max(0, -wave(t, 16))); always(N, 'yaw', (t) => 40 * wave(t, 96)); always(N, 'ly', (t) => 0.4 * wave(t, 16)); always(N, 'ry', (t) => 0.4 * wave(t, 16)); moods(N, ['senang.3', 'tawa.1', 'senang.1'], 32);
}
/* ───────── Kakek mengejar ayam. Hampir. Menerkam. Lepas lagi ───────── */
{
  const track = loop([[-8.4, 0, -6.9], [-2, 0, -7.2], [4, 0, -6.9], [9, 0, -7.4], [7, 0, -11], [3, 0, -13], [-2, 0, -12.4], [-4, 0, -9.4]]), LEN = 150, RUN = 98;
  const gone = (t: number, lead: number) => { const n = Math.floor((t - lead) / LEN), u = t - lead - n * LEN; return n * RUN * 0.19 + 0.19 * Math.min(RUN, u) + 0.9 * Math.min(1, Math.max(0, (u - RUN) / 9)) * 0; };
  const man: Way = (t) => track.at(gone(t, 0)), G = who('pasar_kakek', 'abe', { shirt: '#c94f3d', trim: '#4a3328' }, ...man(A), 90, 0.94, 36), hen = new Hen('pasar_ayam', { x: 0, y: 0, z: -7, yaw: 90, scale: 1, seed: 6 }, onGround); birds2.push(hen);
  run(G, A, Z, man, { arms: 'pump', lean: 16 }); G.pose(A, { A: [0.12, -0.12, 0.95] }, 1, 'cut'); moods(G, ['marah.3', 'ngeden.1', 'marah.2'], 30);
  for (let n = Math.floor(A / LEN); n * LEN < Z; n++) { const t = n * LEN + RUN; if (t < A) continue; G.pose(t - 3, { hip: 0.72 }, 3).hop(t, 8, 0.35).pose(t, { lean: 78, hip: 0.6, A: [0.1, 0.5, 0.9], LF: [0.08, -0.85, -0.45], RF: [0.1, -0.8, -0.5], hp: 60 }, 7, 'line').look(t + 8, 'sakit.5', 1.5).look(t + 18, 'kesal.2', 2).pose(t + 8, { hsq: -0.1 }, 1.5, 'slam').pose(t + 26, { hsq: 0, lean: 30, hip: 0.6 }, 6, 'soft').plant(t + 30, 4).pose(t + 36, { lean: 16, hip: 0.9, hp: 0, A: [0.12, -0.12, 0.95] }, 6); bursts.add('puff', t + 8, () => G.part('chest', t + 8), { n: 6, size: 0.1, speed: 0.8 }); }
  const lead = (t: number) => gone(t, -4) + 1.15, dir = (t: number) => { const [a, b] = track.at(lead(t) - 0.05), [c, d] = track.at(lead(t) + 0.05); return (Math.atan2(c - a, d - b) * 180) / Math.PI; };
  hen.pose(A, { y: 0, up: 1, lid: 0.45, N: [0, 0.02, 0.06], W: 0.5, beak: 0.4 }, 1, 'cut').layer('x', A, Z, (t) => track.at(lead(t + A))[0], true).layer('z', A, Z, (t) => track.at(lead(t + A))[1], true).layer('yaw', A, Z, (t) => dir(t + A), true).flap(A, Z, 7, 0.45, 0.8);
}
/* ───────── Tukang tangga, dan tukang yang memaku tiang bendera ───────── */
{
  const track = loop([[-13, 0, -6.15], [0, 0, -6.1], [13, 0, -6.15], [14, 0, -6.6], [13, 0, -7.0], [0, 0, -7.6], [-13, 0, -7.0], [-14, 0, -6.6]]), way: Way = (t) => track.at(t * 0.075 + 17), h = who('pasar_tangga', 'btr_lee', { shirt: '#5b8f4a', trim: '#f2c14e' }, ...way(A), 90, 1.02, 38);
  run(h, A, Z, way, { arms: 'pump', lean: 3 }); h.pose(A, { R: [0.05, 0.3, 0.2], L: [0.3, -0.8, 0.1], high: 0, hip: 0.955, swing: 0.6 }, 1, 'cut'); moods(h, ['tiup.1', 'polos.2', 'tiup.1', 'senang.5'], 50);
  prop(() => ladder(2.9), (t) => { const [a, b] = way(t), [c, d] = way(t + 1), g = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.atan2(c - a, d - b)); return { p: h.part('chest', t).add(new T.Vector3(-0.17, 0.14, -1.45).applyQuaternion(g)), q: g.multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.03 + 0.02 * wave(t, 12), 0, 0))) }; });
  const px = 7.2, pz = -6.9, P = who('pasar_palu', 'hank', { shirt: '#e0a63a', trim: '#3f7fc4' }, px - 0.18, pz + 0.42, 180 - 20, 1, 39, 1.45); P.pose(A, { hip: 0.9, L: [0.1, 0.35, 0.6], R: [0.3, 0.55, 0.2], stance: 0.08 }, 1, 'cut'); moods(P, ['ngeden.3', 'kesal.1', 'ngeden.1'], 36); always(P, 'ry', (t) => { const u = ((t % 16) + 16) % 16; return u < 9 ? 0.1 * (u / 9) : -0.42 * Math.min(1, (u - 9) / 2) * (1 - Math.max(0, (u - 12) / 4)); }); always(P, 'rz', (t) => { const u = ((t % 16) + 16) % 16; return u < 9 ? -0.1 * (u / 9) : 0.4 * Math.min(1, (u - 9) / 2) * (1 - Math.max(0, (u - 12) / 4)); }); always(P, 'hp', (t) => 4 * wave(t, 16));
  prop(() => ladder(2.9), () => ({ p: world(v(px - 0.18, 0, pz + 0.72), 0), e: [-0.2, 0, 0] })); prop(() => new Toy(0.004).rod(toon(0xb98149), [0, -0.1, 0], [0, 0.2, 0], 0.013).box(toon(0x6d727d), [0, 0.21, 0.01], [0.045, 0.05, 0.13], 0.008).done(), (t) => ({ p: P.part('R', t), e: [-0.9 + 0.9 * Math.max(0, wave(t, 16, 0.4)), Math.PI, 0] }));
}
/* ───────── Walikota menyapa semua orang ───────── */
{
  const track = loop([[-9, 0, -8.9], [0, 0, -8.8], [9, 0, -8.9], [9.4, 0, -9.3], [9, 0, -9.6], [0, 0, -9.5], [-9, 0, -9.6], [-9.4, 0, -9.3]]), way: Way = (t) => track.at(t * 0.062 + 8), h = who('pasar_walikota', 'silas', { shirt: '#6b1f2e', trim: '#d9a846', pants: '#3a3f55' }, ...way(A), 90, 1.05, 40);
  run(h, A, Z, way, { arms: 'pump', lean: 1 }); h.pose(A, { A: [0.2, -0.85, 0.15], high: 0, hip: 0.96, swing: 0.8 }, 1, 'cut'); moods(h, ['senang.2', 'manis.1', 'senang.5'], 40); for (let t = 20; t < Z; t += 58) h.pose(t, { R: [-0.05, 0.62, 0.35], hy: 40 }, 4).pose(t + 6, { hat: 0.12 }, 3, 'pop').pose(t + 16, { hat: 0 }, 3).pose(t + 20, { R: [0.2, -0.85, 0.15], hy: 0 }, 5);
}
/* ───────── Timur: jungkat-jungkit dan penggulung tong ───────── */
export const see = seesaw();
const SEE = { x: 10.2, z: -1.5, yaw: 62 }, tip = (t: number) => 0.2 * wave(t, 40);
for (const s of [-1, 1]) {
  const [fw] = facing(SEE.yaw + 90), h = who(`pasar_jungkit_${s}`, 'billy', s < 0 ? { shirt: '#f08aa0', trim: '#5b4b3e', hair: '#e0b355' } : { shirt: '#7bb24a', trim: '#5b4b3e', hair: '#4a3020', skin: '#d29a74' }, SEE.x, SEE.z, SEE.yaw + (s < 0 ? 90 : -90), 0.72, 42 + s); const spot = (t: number) => v(SEE.x, 0.62 + 1.25 * Math.sin(tip(t)) * s, SEE.z).addScaledVector(fw, -s * 1.22 * Math.cos(tip(t)) * -1);
  h.pose(A, { hip: 0.34, air: 1, LF: [0.2, -0.62, 0.3], RF: [0.2, -0.62, 0.3], A: [0.02, -0.5, 0.5] }, 1, 'cut'); always(h, 'x', (t) => spot(t).x, true); always(h, 'z', (t) => spot(t).z, true); always(h, 'y', (t) => spot(t).y - 0.24, true); always(h, 'bend', (t) => 6 * wave(t, 40, s < 0 ? 0 : 0.5)); always(h, 'hat', (t) => 0.05 * Math.max(0, s * wave(t, 40, -0.2))); moods(h, ['tawa.1', 'senang.3', 'teriak.1', 'tawa.2'], 28, s * 5 + 5);
}
{
  const x = (t: number) => 15.5 + 6 * Math.cos((t / 520) * TAU), R = 0.3, D = who('pasar_tong', 'btr_cole', { shirt: '#c9853f', trim: '#2f5d6b' }, 14, 3.9, 90, 1.02, 45), dir = (t: number) => Math.tanh((x(t + 1) - x(t)) / 0.011); // di ujung ia berjalan memutari tongnya
  run(D, A, Z, (t) => [x(t) - dir(t) * 0.72, 3.9 + 0.78 * (1 - dir(t) ** 2)], { lean: 20 }); D.pose(A, { hip: 0.78, bend: 20, swing: 0, high: 0 }, 1, 'cut').pin('L', A, Z, (t) => v(x(t) - dir(t) * 0.16, 0.6, 3.75), { in: 0, out: 0 }).pin('R', A, Z, (t) => v(x(t) - dir(t) * 0.16, 0.6, 4.05), { in: 0, out: 0 }); moods(D, ['ngeden.1', 'ngeden.4', 'kesal.2'], 34);
  prop(waterBarrel, (t) => ({ p: world(v(x(t), R + 0.02, 3.9 - 0.42), 0), q: new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)).premultiply(new T.Quaternion().setFromAxisAngle(v(0, 0, 1), -x(t) / R)), s: 0.95 }));
}
/* ───────── Barat: anak naik egrang dan ibu menjemur ───────── */
{
  const x = (t: number) => -11.2 + 2.3 * Math.cos((t / 300) * TAU), E = who('pasar_egrang', 'billy', { shirt: '#f0803c', trim: '#3f7fc4', hair: '#2e2523', skin: '#d29a74' }, -11, 1.0, 90, 0.72, 46), H = 0.62; run(E, A, Z, (t) => [x(t), 1.0 + 0.5 * wave(t, 300, 0.25)], { lean: 0 }); E.pose(A, { A: [0.34, -0.42, 0.3], hip: 0.94, high: 0.35, swing: 0.3, stance: 0.13, y: H }, 1, 'cut'); always(E, 'side', (t) => 7 * wave(t, 15)); always(E, 'hr', (t) => 12 * wave(t, 30)); moods(E, ['ngeden.3', 'senang.3', 'takut.2', 'senang.2'], 30);
  for (const s of ['L', 'R'] as const) prop(() => new Toy(0.004).rod(toon(0xc79255), [0, 0, 0], [0, 1.75, 0], 0.02).box(toon(0x8a5a30), [0, H - 0.03, 0.04], [0.05, 0.05, 0.13], 0.01).done(), (t) => { const f = E.part(s === 'L' ? 'LF' : 'RF', t).add(v(0, -0.06, 0)), h = E.part(s, t), up = h.clone().sub(f).normalize(); return { p: f.addScaledVector(up, -H + 0.03), q: new T.Quaternion().setFromUnitVectors(v(0, 1, 0), up) }; });
  const W = nosy(who('pasar_jemur', 'mara', { shirt: '#59a5a0', trim: '#e9d9b0', pants: '#59a5a0' }, -9.6, -4.35, 200, 0.96, 47), 8); W.pose(A, { A: [0.2, 0.62, 0.42], hip: 0.985 }, 1, 'cut'); always(W, 'lx', (t) => 0.22 * wave(t, 48)); always(W, 'rx', (t) => 0.22 * wave(t, 48, 0.5)); always(W, 'ly', (t) => 0.12 * wave(t, 24)); always(W, 'ry', (t) => 0.12 * wave(t, 24, 0.5)); always(W, 'x', (t) => 0.7 * wave(t, 190)); moods(W, ['tiup.1', 'senang.5', 'lega.2'], 44);
}
/* ───────── Selatan: lompat tali, lapak kedua, dan dua bapak bersulang ───────── */
{
  const cx = -0.5, cz = 11.2, turn = (t: number) => (t / 18) * TAU, ends = [-1, 1].map((s) => { const h = who(`pasar_tali_${s}`, 'billy', s < 0 ? { shirt: '#e2483d', trim: '#f7e3a0', hair: '#7a4024' } : { shirt: '#8c5fa8', trim: '#f7e3a0', hair: '#e0b355' }, cx + s * 1.7, cz, s < 0 ? 90 : -90, 0.74, 50 + s); h.pose(A, { R: [0.1, -0.2, 0.6], L: [0.3, -0.6, 0.2], hip: 0.96 }, 1, 'cut'); always(h, 'ry', (t) => 0.3 * Math.cos(turn(t))); always(h, 'rx', (t) => s * 0.3 * Math.sin(turn(t))); always(h, 'hr', (t) => 6 * wave(t, 36)); moods(h, ['senang.2', 'tawa.1', 'senang.1'], 34); return h; });
  ropes2.push({ a: (t) => ends[0].part('R', t), b: (t) => ends[1].part('R', t), swing: turn });
  const M = who('pasar_lompat', 'billy', { shirt: '#3f9f8f', trim: '#f7e3a0', hair: '#2e2523', skin: '#c98d66' }, cx, cz, 180, 0.76, 53); M.pose(A, { A: [0.4, -0.3, 0.15], hip: 0.95 }, 1, 'cut'); always(M, 'y', (t) => 0.24 * Math.max(0, -Math.cos(turn(t) + 0.35))); always(M, 'ly', (t) => 0.3 * -Math.cos(turn(t))); always(M, 'ry', (t) => 0.3 * -Math.cos(turn(t))); moods(M, ['senang.3', 'tawa.1', 'ngeden.3'], 30);
  const Q = nosy(who('pasar_labu', 'de_abe', { shirt: '#e0a63a', trim: '#5b4b3e' }, 5.5, 12.2, 190, 1.05, 54), 4); Q.pose(A, { R: [0.3, 0.6, 0.3], L: [0.2, -0.3, 0.5], hip: 0.965 }, 1, 'cut'); always(Q, 'rx', (t) => 0.25 * wave(t, 18)); always(Q, 'hr', (t) => 8 * wave(t, 36)); always(Q, 'hip', (t) => 0.015 * wave(t, 18)); moods(Q, ['teriak.1', 'senang.2', 'teriak.1', 'senang.1'], 28);
  for (const [i, x] of [-4.6, -3.85].entries()) { const h = nosy(who(`pasar_gelas_${i}`, i ? 'cole' : 'de_walt', i ? { shirt: '#59a5d8', trim: '#4a3328' } : { shirt: '#f1ede4', trim: '#5b8f4a' }, x, 9.3, i ? -120 : 118, 1.02, 56 + i), 3 + i * 4, ['tawa.1', 'sadar.3']); h.pose(A, { R: [-0.02, -0.12, 0.62], L: [0.2, -0.7, 0.2], hip: 0.965 }, 1, 'cut'); always(h, 'ry', (t) => { const u = (((t + i * 3) % 72) + 72) % 72; return u < 12 ? 0.35 * Math.sin((u / 12) * Math.PI) : u > 34 && u < 58 ? 0.42 * Math.sin(((u - 34) / 24) * Math.PI) : 0; }); always(h, 'hp', (t) => { const u = (((t + i * 3) % 72) + 72) % 72; return u > 34 && u < 58 ? 22 * Math.sin(((u - 34) / 24) * Math.PI) : 0; }); always(h, 'bend', (t) => 4 * wave(t, 36, i * 0.5)); moods(h, ['tawa.1', 'senang.1', 'tawa.2', 'senang.3'], 30, i * 11); prop(() => new Toy(0.004).lathe(toon(0xd9a35a), [[0, 0], [0.045, 0], [0.05, 0.1], [0.048, 0.1]]).ball(toon(0xfff6e4), [0, 0.1, 0], [0.047, 0.025, 0.047], undefined, 14).ring(toon(0xb98149), [0.062, 0.05, 0], 0.026, 0.007).done(), (t) => ({ p: h.part('R', t).add(v(0, -0.03, 0)) })); }
}
/* ───────── Barat daya: penjual semangka melempar dagangannya, dua anak berkejaran memutari tiang bendera ───────── */
{
  const S = nosy(who('pasar_semangka', 'btr_don', { shirt: '#3f9f8f', trim: '#f2c14e' }, -10.25, 4.4, 128, 1.02, 58), 4, ['sadar.3', 'bingung.2']), beat = (t: number) => (((t % 24) + 24) % 24) / 24;
  S.pose(A, { L: [0.05, -0.3, 0.6], R: [0.05, -0.3, 0.6], hip: 0.955 }, 1, 'cut'); for (const k of ['ly', 'ry'] as const) always(S, k, (t) => { const u = beat(t); return u < 0.2 ? 0.45 * Math.sin((u / 0.2) * Math.PI) : -0.12 * Math.max(0, Math.sin(((u - 0.75) / 0.25) * Math.PI)); }); always(S, 'hip', (t) => -0.05 * Math.max(0, Math.sin(((beat(t) - 0.75) / 0.25) * Math.PI))); always(S, 'hr', (t) => 7 * wave(t, 48)); always(S, 'hp', (t) => 14 * Math.max(0, Math.sin(beat(t) * Math.PI))); moods(S, ['teriak.1', 'kagum.1', 'senang.2', 'teriak.1'], 30);
  prop(() => fruit('melon', 0.15), (t) => { const u = beat(t), y = u > 0.1 && u < 0.75 ? 4 * 0.95 * ((u - 0.1) / 0.65) * (1 - (u - 0.1) / 0.65) : 0; return { p: S.part('L', t).lerp(S.part('R', t), 0.5).add(v(0, 0.13 + y, 0)), e: [t * 0.14, 0, 0.3] }; });
  for (const [i, over] of [{ shirt: '#f5b83d', trim: '#3a5f8a', hair: '#e0b355' }, { shirt: '#4f86c6', trim: '#f7e3a0', hair: '#4a3020', skin: '#d29a74' }].entries()) {
    const a = (t: number) => (t / 66 - i * 0.12) * TAU, way: Way = (t) => [-7.6 + 2.0 * Math.cos(a(t)), 8.6 + 1.4 * Math.sin(a(t))], h = who(`pasar_kejar_${i}`, 'billy', over, ...way(A), 0, 0.7, 60 + i); run(h, A, Z, way, { arms: i ? 'fist' : 'up', lean: 10 }); moods(h, i ? ['senang.3', 'ngeden.3', 'tawa.1'] : ['tawa.1', 'teriak.1', 'senang.3'], 32, i * 7);
  }
}
for (const h of sellers) extras.push({ h, look: { ...CAST.find((c) => c.id === 'hank')!, shirt: '#d9803a', trim: '#5b8f4a', scale: 1.04 } });
for (const e of extras) e.h.prepare(A, Z);
for (const h of birds2) h.prepare(A, Z);

/* ───────── Benda diam dan yang tertiup angin ───────── */
export function buildPasar(set: T.Group) {
  const at = (o: T.Object3D, x: number, z: number, yaw = 0, y = 0, s = 1) => { o.position.set(x + ORIGIN[0], y, z + ORIGIN[2]); o.rotation.y = (yaw * Math.PI) / 180; o.scale.setScalar(s); set.add(o); return o; };
  const stalls: Array<[number, number, number, number, Fruit[]]> = [[-3.35, -5.35, 6, 0xe2483d, ['orange', 'apple', 'lemon']], [-6.9, -5.3, 14, 0x3f9f8f, ['melon', 'tomato', 'pumpkin']], [8.7, -5.2, -16, 0xf0803c, ['pumpkin', 'apple', 'melon']], [5.5, 11.5, 188, 0x3f7fc4, ['pumpkin', 'orange', 'pumpkin']], [-9.6, 3.9, 128, 0xf5b83d, ['apple', 'lemon', 'melon']], [11.6, 2.5, -112, 0x7bb24a, ['tomato', 'orange', 'lemon']]];
  const flaps = stalls.flatMap(([x, z, yaw, a, goods], i) => { const s = marketStall({ a, goods, seed: i + 3 }); at(s.group, x, z, yaw); return s.flaps; });
  for (const [x, z, y] of [[3.7, -5.05, -14], [4.75, -5.6, 20], [-8.3, -4.1, 70], [9.5, 4.4, 10]] as const) at(strawBale(), x, z, y);
  for (const [x, z] of [[-5.45, -5.75], [6.9, -5.4], [7.35, -5.0], [-8.4, 3.2], [3.9, 11.9]] as const) at(waterBarrel(), x, z, x * 40);
  for (const [x, z, y, h, i] of [[-4.85, -5.95, 12, 0, 1], [-4.8, -5.95, 30, 0.45, 2], [6.75, -5.95, -10, 0, 3], [-10.6, 3.1, 40, 0, 4], [7.0, 11.4, 8, 0, 5], [12.4, 1.4, 60, 0, 6]] as const) at(crate(i).group, x, z, y, h);
  const pile = new Toy(0.006), org = toon(0xea7a24), stem = toon(0x5c7a34); for (const [x, y, z, r] of [[4.55, 0.13, -4.3, 0.16], [4.85, 0.12, -4.45, 0.14], [4.68, 0.33, -4.4, 0.13], [-5.75, 0.14, -4.95, 0.17], [4.05, 0.14, 11.0, 0.17], [4.35, 0.12, 11.2, 0.14]] as const) pile.ball(org, [x, y, z], [r * 1.12, r * 0.86, r * 1.12], undefined, 18).rod(stem, [x, y + r * 0.8, z], [x + 0.02, y + r * 1.2, z], 0.018, 0.013, 7); at(pile.done(true, true), 0, 0);
  const post = new Toy(0.006), wood = toon(0x9a6a3c), POSTS: Array<[number, number]> = [[-5.2, -6.9], [7.2, -6.9], [-5.6, 5.6], [7.6, 5.6]]; for (const [x, z] of POSTS) post.rod(wood, [x, 0, z], [x, 4.75, z], 0.06, 0.045, 12).ball(toon(0xf5b83d), [x, 4.8, z], 0.085, undefined, 14).add(wood, new T.CylinderGeometry(0.16, 0.2, 0.16, 14), [x, 0.08, z]); at(post.done(true, true), 0, 0);
  const lines: Array<[P3, P3, number]> = [[[-5.2, 4.65, -6.9], [7.2, 4.65, -6.9], 1.0], [[-5.2, 4.6, -6.9], [7.6, 4.6, 5.6], 0.55], [[7.2, 4.6, -6.9], [-5.6, 4.6, 5.6], 0.55], [[-5.2, 4.6, -6.9], [-13.4, 4.3, -8.2], 0.7], [[7.2, 4.6, -6.9], [15.4, 4.3, -8.2], 0.7], [[-5.6, 4.6, 5.6], [7.6, 4.6, 5.6], 0.3]];
  const strings = lines.map(([a, b, sag], i) => { const l = bunting(a, b, { sag, seed: i }); at(l.group, 0, 0); return l; }), wash = laundry(3.6); at(wash.group, -9.6, -5.0, 14);
  set.add(bunch.group); at(see.group, SEE.x, SEE.z, SEE.yaw); at(parasol(), 8.7, -3.9, 20, 0.02, 1.0).visible = false;
  const views = extras.map(({ h, look }) => { const view = new StickmanView(), wardrobe = new Wardrobe(look, view); view.selectRing.visible = false; set.add(view.group);
    // Garis tinta tidak perlu ikut menjatuhkan bayangan: bentuk di dalamnya sudah.
    view.group.traverse((o) => { if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial) o.castShadow = false; });
    return { h, view, wardrobe }; });
  const fowl = birds2.map((h) => { const m = henModel(); set.add(m.root); return { h, m }; });
  const flock = Array.from({ length: 7 }, (_, i) => { const b = bird([0x4a4f5c, 0xf4efe2, 0x5b6f8c][i % 3]); b.group.scale.setScalar(1.15); set.add(b.group); return b; });
  const ropeMeshes = ropes2.map(() => { const m = new T.Mesh(new T.BufferGeometry(), toon(0xf3d9a0)); m.castShadow = true; m.frustumCulled = false; set.add(m); return m; });
  return (t: number) => {
    for (const { h, view, wardrobe } of views) h.draw(t, view, wardrobe);
    for (const { h, m } of fowl) h.draw(t, m);
    flaps.forEach((f, i) => { f.rotation.x = 0.16 * Math.sin(t * 0.2 + i * 0.8) + 0.07 * Math.sin(t * 0.49 + i * 1.7); });
    for (const s of strings) s.wave(t);
    wash.wave(t); bunch.group.position.copy(holder.part('L', t)); bunch.wave(t, 0.05 * wave(t, 80), 0.03 * wave(t, 66)); see.plank.rotation.z = tip(t);
    flock.forEach((b, i) => { const a = t * 0.012 + i * 0.16, r = 13 + 1.6 * Math.sin(i * 2.1), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7 - 24; b.group.position.set(x + ORIGIN[0], 11 + 0.8 * Math.sin(i * 1.7) + 0.4 * Math.sin(t * 0.05 + i), z + ORIGIN[2]); b.group.rotation.set(0, Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.7), 0.25); b.flap(0.2 + 0.75 * Math.sin(t * 0.9 + i * 1.3)); });
    ropes2.forEach((r, i) => { const a = r.a(t), b = r.b(t), s = r.swing(t), pts = Array.from({ length: 11 }, (_, k) => { const u = k / 10, bow = 0.72 * 4 * u * (1 - u); return a.clone().lerp(b, u).add(v(0, Math.cos(s) * bow, Math.sin(s) * bow)); }); ropeMeshes[i].geometry.dispose(); ropeMeshes[i].geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 26, 0.013, 6); });
  };
}
