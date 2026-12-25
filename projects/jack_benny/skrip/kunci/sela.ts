/** Kunci · Rosa, Moe, dan Billy sebelum giliran mereka: selalu punya urusan sendiri, jadi penonton sudah kenal mereka. */
import * as T from 'three';
import { handMirror, lollipop, pieTower } from 'rigmo/assets/slapstick';
import type { BodyKey } from 'rigmo/sim/acting/human';
import { always, flat, wave } from 'rigmo/sim/acting/moves';
import type { Way } from 'rigmo/sim/acting/run';
import { TAU } from 'rigmo/sim/mathx';
import { CANDY, billy as K, cue, prop, rosa as R, moe as M, show } from './panggung';
import { trayAt } from './c_karet';

const A = -24, start = (n: string) => show.find(n).from;

/* ── Rosa mengagumi wignya di cermin, lalu berjalan anggun ke kanan ── */
{
  // Mulai adegan pai ia berjalan memutari kepala kuda, supaya nanti lewat di depan penonton.
  const go = start('ide karet'), to = start('lempar wig') - 0.6, walk = (t: number) => Math.min(1, Math.max(0, (t - go) / (to - go)));
  const path = new T.CatmullRomCurve3([[-4.7, -2.7], [-1.5, -2.9], [3.2, -2.9], [7.6, -2.6], [8.9, 0.2], [7.4, 2.2]].map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), spot = (t: number) => path.getPointAt(walk(t));
  const face = (t: number) => { const a = path.getTangentAt(Math.min(0.999, Math.max(0.001, walk(t)))); return (Math.atan2(a.x, a.z) * 180) / Math.PI; };
  const full = (key: BodyKey, fn: (t: number) => number, set = false) => always(R, key, A, to, fn, set);
  R.pose(A, { ...flat, y: 0, yaw: 40, hip: 0.965, R: [0.02, 0.16, 0.56], L: [0.2, -0.5, 0.35] }, 1, 'cut').gaze(A, null);
  full('x', (t) => spot(t).x + (walk(t) > 0 ? 0 : 0.25 * wave(t, 190)), true); full('z', (t) => spot(t).z, true); full('yaw', (t) => (walk(t) > 0.005 ? face(t) : 22 + 34 * wave(t, 120)), true);
  full('ox', (t) => 0.035 * wave(t, 30)); full('hr', (t) => 9 * wave(t, 60)); full('twist', (t) => 9 * wave(t, 30, 0.25)); full('hp', (t) => 5 * wave(t, 45));
  for (let t = A + 6, i = 0; t < to - 20; t += 40, i++) {
    R.look(t, ['cinta.1', 'lega.2', 'senang.5', 'manis.1', 'licik.4'][i % 5], 2.5).pose(t + 4, { L: [0.16, 0.74, 0.22] }, 4);
    for (let k = 0; k < 3; k++) R.kick(t + 10 + k * 5, 'ly', 0.08, 8, 2.5);
    R.pose(t + 26, { L: [0.24, -0.5, 0.35] }, 5);
  }
  prop(handMirror, (t) => (t < to ? { p: R.part('R', t), e: [0.1, (R.body.ch.yaw.goal(t) * Math.PI) / 180 + Math.PI, 0] } : null));
}
/* ── Moe mondar-mandir memamerkan menara painya ── */
{
  const to = start('lempar pai') - 0.6, full = (key: BodyKey, fn: (t: number) => number, set = false) => always(M, key, A, to, fn, set);
  M.pose(A, { ...flat, y: 0, hip: 0.96, R: [0.3, 0.86, 0.22], re: 20, L: [0.42, -0.62, 0.05], le: -40 }, 1, 'cut').gaze(A, null);
  full('x', (t) => 7.0 + 0.95 * wave(t, 210), true); full('z', () => -2.5, true); full('yaw', (t) => 20 + 62 * Math.cos((t / 210) * TAU), true); full('hr', (t) => 7 * wave(t, 40)); full('ox', (t) => 0.03 * wave(t, 40)); full('hip', (t) => 0.014 * wave(t, 20));
  for (let t = A + 3, i = 0; t < to - 12; t += 34, i++) {
    M.look(t, ['tiup.1', 'senang.5', 'teriak.1', 'senang.2', 'tiup.1'][i % 5], 2.5);
    if (i % 3 === 2) M.pose(t, { L: [0.3, 0.45, 0.45] }, 4).kick(t + 6, 'lx', 0.14, 4, 8).pose(t + 24, { L: [0.42, -0.62, 0.05] }, 5);
  }
  prop(pieTower, (t) => (t < to ? { p: trayAt(t), e: [0, 0, 0.04 * wave(t, 26)] } : null));
}
/* ── Penjual permen lewat persis di depan kandang, Billy membuntuti ── */
const pass = show.at('permen lewat');
/** Jalur penjual permen dan hadapnya. Orangnya sendiri digambar bersama warga pasar. */
export const candy = {
  way: ((t) => {
    const u = t - pass;
    return [u < 0 ? -3.3 + 0.052 * u : u < 68 ? -3.3 + CANDY * u : u < 124 ? 3.5 + CANDY * (u - 68) : 9.1 + 0.25 * wave(t, 160), u < 0 ? 1.55 + 1.3 * Math.min(1, -u / 60) : u < 68 ? 1.55 : 1.55 + 3.2 * Math.min(1, (u - 68) / 56)];
  }) as Way,
  yaw: (t: number) => (t < pass + 124 ? 88 : 30 * wave(t, 130) - 20),
};
{
  const gone = pass + 104, full = (key: BodyKey, fn: (t: number) => number, set = false) => always(K, key, A, gone, fn, set);
  K.pose(A, { ...flat, y: 0, hip: 0.95, R: [0.05, 0.05, 0.5], L: [0.2, 0.6, 0.5], high: 0.3 }, 1, 'cut').gaze(A, null);
  full('x', (t) => candy.way(t - 7)[0] - 0.9, true); full('z', (t) => candy.way(t - 7)[1] + 0.15, true); full('yaw', () => 88, true); full('y', (t) => 0.1 * Math.max(0, wave(t, 13)));
  for (let t = A, i = 0; t < gone; t += 9, i++) K.look(t, i % 2 ? 'ngiler.2' : 'kagum.1', 1.6, i % 2 ? { lick: 1.2 } : {});
  K.pose(gone, { x: 60 }, 1, 'cut');
  prop(lollipop, (t) => (t < gone ? { p: K.part('R', t), e: [0.12, 0.6, 0.1], s: 0.86 } : null));
  cue(pass + 4, 'lonceng permen', 0.7); cue(pass + 14, 'lonceng permen', 0.7);
}
