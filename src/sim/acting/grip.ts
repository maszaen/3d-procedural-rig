/**
 * Mencari sudut pergelangan untuk satu pegangan. Tangan yang ditulis dengan `pin` selalu sampai ke letaknya, tapi ke mana jarinya
 * menunjuk bergantung `roll`, `flex`, `dev`, dan putaran siku. Di tepi batas sendi, bergeser sedikit saja sudah membalik lengannya.
 * Fungsi ini mencoba semua sudut, memilih yang arahnya paling dekat dan yang tidak gampang terbalik. Alat waktu menulis akting,
 * bukan untuk dipanggil saat film diputar (sekitar 0,1 detik per pegangan).
 *
 *   findGrip(jack, f(12), 'R', letakSelimut, { by: 'palm', shape: 'santai', fingers: [0.7, -0.2, -0.5], back: [0, 1, 0] })[0]
 *   // { turn: 20, roll: 28, flex: 6, dev: 5, shaky: 4, slip: 0, off: 11 } → .pose(t, { re: 20 }).hand(t, 'R', 'santai', 9, { roll: 28, flex: 6, dev: 5 })
 */
import * as T from 'three';
import type { HandShape } from './handshapes';
import { Human, type V3 } from './human';

export interface Grip {
  /** Putaran siku: `le` atau `re` di `pose`. */
  turn: number;
  roll: number; flex: number; dev: number;
  /** Seberapa jauh tangannya berputar kalau badan atau sasarannya bergeser sedikit, derajat. Di atas 12 = pilih yang lain. */
  shaky: number;
  /** Seberapa jauh telapaknya meleset, milimeter, termasuk saat badannya bergeser sedikit. */
  slip: number;
  /** Selisih arah jari dan punggung tangan dari yang diminta, derajat. */
  off: number;
}

const DEG = 180 / Math.PI, RANGE = [[-60, 60], [-120, 125], [-60, 60], [-24, 24]] as const;

/** `at` = letak yang dipegang (ruang set). `fingers` = arah jari, `back` = arah punggung tangan, di ruang set. */
export function findGrip(h: Human, t: number, side: 'L' | 'R', at: T.Vector3, o: { by?: 'palm' | 'pinch' | 'index' | 'little'; shape?: HandShape; fingers: V3; back?: V3; count?: number }): Grip[] {
  const i = side === 'R' ? 1 : 0, e = side === 'R' ? 're' : 'le', { by = 'palm', shape = 'santai', count = 3 } = o, want = new T.Vector3(...o.fingers).normalize(), top = o.back && new T.Vector3(...o.back).normalize(), z = new T.Vector3(), y = new T.Vector3();
  const now = Object.fromEntries(Object.entries(h.body.ch).map(([k]) => [k, h.get(k as keyof typeof h.body.ch, t)])) as Record<keyof typeof h.body.ch, number>;
  const hold = (a: readonly number[], bend = 0, twist = 0, up = 0) => {
    const c = new Human('coba', { ...h.home, stride: 3, steady: false });
    for (const k of Object.keys(now) as Array<keyof typeof now>) c.body.ch[k].to(-100, now[k], 0.01, 'cut');
    c.body.ch[e].to(-99, a[0], 0.01, 'cut'); c.body.ch.bend.to(-99, now.bend + bend, 0.01, 'cut'); c.body.ch.twist.to(-99, now.twist + twist, 0.01, 'cut');
    c.solids = h.solids;
    c.hand(-100, side, shape, 0.1, { roll: a[1], flex: a[2], dev: a[3] }, 'cut').pin(side, -100, 100, () => at.clone().setY(at.y + up), { in: 0, out: 0, by });
    c.prepare(-20, 20); c.part(side, 0);
    return { q: c.handQ[i].clone(), slip: c.slip[i] * 1000 };
  };
  const rate = (a: readonly number[]) => {
    const r = hold(a), off = z.set(0, 0, 1).applyQuaternion(r.q).angleTo(want) * DEG, lean = top ? y.set(0, 1, 0).applyQuaternion(r.q).angleTo(top) * DEG : 0;
    return { ...r, off: Math.max(off, lean), sum: off + lean * 0.7 + r.slip * 0.9 + (Math.abs(a[2]) + Math.abs(a[3])) * 0.08 + Math.abs(a[0]) * 0.04 };
  };
  const list: Array<{ a: number[]; r: ReturnType<typeof rate> }> = [];
  for (const s of [-45, -20, 0, 20, 45]) for (let roll = -110; roll <= 120; roll += 23) for (const flex of [-50, -30, -10, 10, 30, 50]) for (const dev of [-18, 0, 18]) list.push({ a: [s, roll, flex, dev], r: rate([s, roll, flex, dev]) });
  const rough = list.sort((p, q) => p.r.sum - q.r.sum).slice(0, 5).map((s) => {
    let best = s;
    for (const step of [10, 5, 2.5]) for (let n = 0; n < 2; n++) for (let k = 0; k < 4; k++) for (const m of [-step, step]) { const a = [...best.a]; a[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], a[k] + m)); const r = rate(a); if (r.sum < best.r.sum) best = { a, r }; }
    // Badannya bernapas dan sasarannya bergeser sedikit: tangannya tidak boleh terbalik atau terlepas.
    let shaky = 0, slip = best.r.slip;
    for (let k = 0; k < 4; k++) for (const m of [-4, 4]) { const a = [...best.a]; a[k] += m; shaky = Math.max(shaky, hold(a).q.angleTo(best.r.q) * DEG); }
    for (const [b, w, u] of [[2, 0, 0], [-2, 0, 0], [0, 3, 0], [0, -3, 0], [0, 0, 0.012], [0, 0, -0.012]]) { const r = hold(best.a, b, w, u); slip = Math.max(slip, r.slip); shaky = Math.max(shaky, r.q.angleTo(best.r.q) * DEG); }
    return { a: best.a, sum: best.r.sum + Math.max(0, shaky - 12) * 3 + slip * 2, grip: { turn: best.a[0], roll: best.a[1], flex: best.a[2], dev: best.a[3], shaky: Math.round(shaky), slip: Math.round(slip), off: Math.round(best.r.off) } };
  });
  return rough.sort((p, q) => p.sum - q.sum).slice(0, count).map((s) => s.grip);
}
