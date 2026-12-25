/** Kunci · Rosa, Moe, dan Billy sebelum giliran mereka: selalu punya urusan sendiri, jadi penonton sudah kenal mereka. */
import * as T from 'three';
import { lollipop } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import { Human } from 'rigmo/sim/acting/human';
import { CANDY, billy as K, cue, extrasTalk, onGround, prop, rosa as R, moe as M, show } from './panggung';
import { flat } from './b_tangan';
import { trayAt, pieTower } from './c_karet';

const A = -24, TAU = Math.PI * 2, wave = (t: number, p: number, o = 0) => Math.sin((t / p + o) * TAU);
/** Penjual permen: digambar bersama warga pasar. */
export const sellers: Human[] = [];
const start = (n: string) => show.shots.find((s) => s.name === n)!.from;

/* ── Rosa mengagumi wignya di cermin, lalu berjalan anggun ke kanan ── */
{
  // Mulai adegan pai ia berjalan memutari kepala kuda, supaya nanti lewat di depan penonton.
  const go = start('ide karet'), to = start('lempar wig') - 0.6, walk = (t: number) => Math.min(1, Math.max(0, (t - go) / (to - go)));
  const path = new T.CatmullRomCurve3([[-4.7, -2.7], [-1.5, -2.9], [3.2, -2.9], [7.6, -2.6], [8.9, 0.2], [7.4, 2.2]].map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), spot = (t: number) => path.getPointAt(walk(t)), face = (t: number) => { const u = walk(t), a = path.getTangentAt(Math.min(0.999, Math.max(0.001, u))); return (Math.atan2(a.x, a.z) * 180) / Math.PI; };
  R.pose(A, { ...flat, y: 0, yaw: 40, hip: 0.965, R: [0.02, 0.16, 0.56], L: [0.2, -0.5, 0.35] }, 1, 'cut');
  const at = { set: true, in: 0, out: 0 }, full = (key: Parameters<Human['layer']>[0], fn: (t: number) => number, o = {}) => R.layer(key, A, to, (t) => fn(t + A), { in: 0, out: 0, ...o });
  full('x', (t) => spot(t).x + 0.25 * wave(t, 190) * (walk(t) > 0 ? 0 : 1), at); full('z', (t) => spot(t).z, at); full('yaw', (t) => (walk(t) > 0.005 ? face(t) : 22 + 34 * wave(t, 120)), at);
  full('ox', (t) => 0.035 * wave(t, 30)); full('hr', (t) => 9 * wave(t, 60)); full('twist', (t) => 9 * wave(t, 30, 0.25)); full('hp', (t) => 5 * wave(t, 45));
  for (let t = A + 6, i = 0; t < to - 20; t += 40, i++) { R.look(t, ['cinta.1', 'lega.2', 'senang.5', 'manis.1', 'licik.4'][i % 5], 2.5).pose(t + 4, { L: [0.16, 0.74, 0.22] }, 4); for (let k = 0; k < 3; k++) R.kick(t + 10 + k * 5, 'ly', 0.08, 8, 2.5); R.pose(t + 26, { L: [0.24, -0.5, 0.35] }, 5); }
  R.gaze(A, null); prop(() => { const t = new Toy(0.004), g = toon(0xe0ab3f); return t.ring(g, [0, 0.14, 0], 0.085, 0.012).add(toon(0xcfe6f2), new T.CylinderGeometry(0.082, 0.082, 0.012, 26), [0, 0.14, 0], [Math.PI / 2, 0, 0]).rod(g, [0, 0.05, 0], [0, -0.08, 0], 0.013).done(); }, (t) => (t < to ? { p: R.part('R', t), e: [0.1, (R.body.ch.yaw.goal(t) * Math.PI) / 180 + Math.PI, 0] } : null));
}
/* ── Moe mondar-mandir memamerkan menara painya ── */
{
  const to = start('lempar pai') - 0.6, x = (t: number) => 7.0 + 0.95 * wave(t, 210), full = (key: Parameters<Human['layer']>[0], fn: (t: number) => number, o = {}) => M.layer(key, A, to, (t) => fn(t + A), { in: 0, out: 0, ...o }), set = { set: true };
  M.pose(A, { ...flat, y: 0, hip: 0.96, R: [0.3, 0.86, 0.22], re: 20, L: [0.42, -0.62, 0.05], le: -40 }, 1, 'cut'); full('x', x, set); full('z', () => -2.5, set); full('yaw', (t) => 20 + 62 * Math.cos((t / 210) * TAU), set); full('hr', (t) => 7 * wave(t, 40)); full('ox', (t) => 0.03 * wave(t, 40)); full('hip', (t) => 0.014 * wave(t, 20));
  for (let t = A + 3, i = 0; t < to - 12; t += 34, i++) { M.look(t, ['tiup.1', 'senang.5', 'teriak.1', 'senang.2', 'tiup.1'][i % 5], 2.5); if (i % 3 === 2) M.pose(t, { L: [0.3, 0.45, 0.45] }, 4).kick(t + 6, 'lx', 0.14, 4, 8).pose(t + 24, { L: [0.42, -0.62, 0.05] }, 5); }
  M.gaze(A, null); prop(pieTower, (t) => (t < to ? { p: trayAt(t), e: [0, 0, 0.04 * wave(t, 26)] } : null));
}
/* ── Penjual permen lewat persis di depan kandang, Billy membuntuti ── */
{
  const pass = show.at('permen lewat'), way = (t: number) => { const u = t - pass; return u < 0 ? -3.3 + 0.052 * u : u < 68 ? -3.3 + CANDY * u : u < 124 ? 3.5 + CANDY * (u - 68) : 9.1 + 0.25 * wave(t, 160); }, zed = (t: number) => { const u = t - pass; return u < 0 ? 1.55 + 1.3 * Math.min(1, -u / 60) : u < 68 ? 1.55 : 1.55 + 3.2 * Math.min(1, (u - 68) / 56); };
  const P = new Human('pasar_permen', { x: way(A), y: 0, z: zed(A), yaw: 90, scale: 1.04, seed: 61, space: onGround }), Z = show.length + 30; sellers.push(P);
  const full = (h: Human, key: Parameters<Human['layer']>[0], fn: (t: number) => number, end = Z, o = {}) => h.layer(key, A, end, (t) => fn(t + A), { in: 0, out: 0, ...o }), set = { set: true };
  P.pose(A, { ...flat, y: 0, hip: 0.95, R: [0.0, 0.05, 0.5], L: [0.3, 0.55, 0.35] }, 1, 'cut'); full(P, 'x', way, Z, set); full(P, 'z', zed, Z, set); full(P, 'yaw', (t) => (t < pass + 124 ? 88 : 30 * wave(t, 130) - 20), Z, set); full(P, 'lx', (t) => 0.2 * wave(t, 18)); full(P, 'hr', (t) => 6 * wave(t, 36)); full(P, 'hip', (t) => 0.02 * wave(t, 20));
  for (let t = A, i = 0; t < Z; t += 33, i++) P.look(t, ['teriak.1', 'senang.2', 'teriak.1', 'senang.1'][i % 4], 2.5);
  for (const speak of extrasTalk.penjual ?? []) speak(P);
  prop(candyRack, (t) => ({ p: P.part('R', t).setY(0.03 + 0.02 * Math.abs(wave(t, 20))), e: [0, t * 0.02, 0.05 * wave(t, 40)], s: 1 }));
  const gone = pass + 104, bx = (t: number) => way(t - 7) - 0.9; K.pose(A, { ...flat, y: 0, hip: 0.95, R: [0.05, 0.05, 0.5], L: [0.2, 0.6, 0.5], high: 0.3 }, 1, 'cut'); full(K, 'x', bx, gone, set); full(K, 'z', (t) => zed(t - 7) + 0.15, gone, set); full(K, 'yaw', () => 88, gone, set); full(K, 'y', (t) => 0.1 * Math.max(0, wave(t, 13)), gone); for (let t = A, i = 0; t < gone; t += 9, i++) K.look(t, i % 2 ? 'ngiler.2' : 'kagum.1', 1.6, i % 2 ? { lick: 1.2 } : {}); K.pose(gone, { x: 60 }, 1, 'cut'); K.gaze(A, null);
  prop(lollipop, (t) => (t < gone ? { p: K.part('R', t), e: [0.12, 0.6, 0.1], s: 0.86 } : null)); cue(pass + 4, 'lonceng permen', 0.7); cue(pass + 14, 'lonceng permen', 0.7);
}
/** Gagang berbalut jerami penuh permen, tradisi penjual keliling. */
function candyRack() {
  const g = new T.Group(), t = new Toy(0.005); t.rod(toon(0xb98149), [0, 0, 0], [0, 2.42, 0], 0.022).lathe(toon(0xe7bd5c), [[0, 1.72], [0.085, 1.74], [0.105, 2.0], [0.09, 2.3], [0, 2.34]]).ring(toon(0xc23b2c), [0, 1.8, 0], 0.094, 0.01, [Math.PI / 2, 0, 0]).ring(toon(0xc23b2c), [0, 2.22, 0], 0.097, 0.01, [Math.PI / 2, 0, 0]); g.add(t.done());
  const hues = [0xe8465a, 0xf5b83d, 0x3f9f8f, 0x4a8fe0, 0xf08aa0, 0x7bb24a]; for (let i = 0; i < 11; i++) { const o = lollipop(hues[i % 6]), a = i * 2.4, y = 1.84 + 0.045 * i; o.position.set(Math.cos(a) * 0.08, y, Math.sin(a) * 0.08); o.rotation.set(0, -a, 0); o.rotateZ(-0.95); o.scale.setScalar(0.95); g.add(o); }
  return g;
}
