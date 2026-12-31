/**
 * Lampu film satu panggung: lentera, lampu minyak, api tungku, dan cahaya yang masuk lewat jendela. Lampunya sedikit dan jumlahnya
 * tetap sepanjang scene, lalu dipinjamkan ke cahaya yang sedang menyala, jadi menambah cahaya tidak menambah beban dan potongan
 * gambar tidak tersendat. Letak di ruang set, waktu dalam frame akting.
 *
 *   const lampu = new Lamps(stage, { glows: 3, beams: 1 });
 *   lampu.glow(f(0), f(200), { at: [1.2, 0.9, 0], color: 0xffb060, power: flicker(1.4, 3), reach: 6 });
 *   lampu.beam(f(0), f(200), { at: [-7, 2.2, 0], aim: [0, 1.4, 0], color: 0xffc27a, power: 30, angle: 14 });
 *
 * Di dalam gua: `new Lamps(stage, { glows: 4, cave: { cast: [jack] } })`. Lampu yang sama menerangi batunya, dan orang di `cast` membuat bayangan di dindingnya.
 */
import * as T from 'three';
import type { Human, V3 } from '../../sim/acting/human';
import { CAVE_LIMBS, lightCave, type CaveLamp, type CaveLimb } from '../../sim/caveLight';
import type { AnyStage, OnStage } from './stage';

type Spot3 = V3 | ((t: number) => T.Vector3 | V3);
type Level = number | ((t: number) => number);
export interface GlowOpts {
  at: Spot3; color?: number; power?: Level;
  /** Sampai sejauh ini cahayanya habis, meter. */
  reach?: number;
  /** Seberapa cepat meredup dengan jarak: 1 = lembut untuk ruangan, 2 = seperti sungguhan. */
  decay?: number;
  /** Seberapa kuat ia menerangi batu gua, dibanding orangnya. Bawaannya 1, dan 0 untuk cahaya pengisi. */
  rock?: number;
}
export interface CaveLook {
  /** Yang bayangannya jatuh di dindingnya. Yang pertama lengkap sampai lengannya. */
  cast?: Human[];
  /** Pantulan biru yang mengisi gelapnya: 1 = seperti waktu bermain, 0 = gelap total. */
  fill?: Level;
  /** Cahaya siang yang masuk dari mulut guanya. */
  day?: Level;
}
export interface BeamOpts extends GlowOpts {
  aim: Spot3;
  /** Setengah sudut kerucutnya, derajat. */
  angle?: number;
  /** Lembutnya tepi kerucut, 0..1. */
  soft?: number;
  /** Dari jarak ini cahayanya sudah berbayangan, meter. */
  near?: number;
}
/** Api yang bergoyang di sekitar `power`: tidak pernah padam, tidak pernah berulang persis. */
export const flicker = (power: number, seed = 1, depth = 0.13) => (t: number) => power * (1 - depth * (0.5 + 0.28 * Math.sin(t * 0.53 + seed) + 0.17 * Math.sin(t * 1.27 + seed * 2.3) + 0.1 * Math.sin(t * 2.9 + seed * 5.1)));

interface Lit<O> { from: number; to: number; o: O }
const spot = (p: Spot3, t: number, out: T.Vector3) => { const q = typeof p === 'function' ? p(t) : p; return Array.isArray(q) ? out.set(...q) : out.copy(q); };
const level = (p: Level | undefined, t: number, base: number) => (typeof p === 'function' ? p(t) : (p ?? base));

/** Ruas badan orang-orang ini di frame `t`, untuk bayangannya di batu gua. */
function limbsOf(cast: Human[], t: number) {
  const out: CaveLimb[] = [];
  cast.forEach((h, n) => {
    h.part('pelvis', t);
    const w = h.wp, s = h.home.scale, put = (a: T.Vector3, b: T.Vector3, r: number) => { if (out.length < CAVE_LIMBS) out.push({ a: a.clone(), b: b.clone(), r: r * s }); };
    put(w.headC, w.headC, 0.18); put(w.pelvis, w.neckBase, 0.13);
    for (const i of [0, 1] as const) if (n) put(w.hip[i], w.ankle[i], 0.065); else { put(w.hip[i], w.knee[i], 0.068); put(w.knee[i], w.ankle[i], 0.055); put(w.shoulder[i], w.elbow[i], 0.045); put(w.elbow[i], w.hand[i], 0.042); }
  });
  return out;
}

export class Lamps {
  private glows: Array<Lit<GlowOpts>> = [];
  private beams: Array<Lit<BeamOpts>> = [];
  constructor(private stage: AnyStage, o: { glows?: number; beams?: number; shadow?: number; cave?: CaveLook } = {}) {
    const { glows = 3, beams = 1, shadow = 2048, cave } = o, zero = new T.Vector3(...stage.origin);
    stage.add((set) => {
      const board = new T.Object3D(); if (cave) set.add(board);
      const points = Array.from({ length: glows }, () => { const l = new T.PointLight(0xffffff, 0, 6, 1); l.name = 'Film lamp'; set.add(l); return l; });
      const cones = Array.from({ length: beams }, () => {
        const l = new T.SpotLight(0xffffff, 0, 20, 0.4, 0.3, 1);
        l.name = 'Film beam'; l.castShadow = true;
        l.shadow.mapSize.set(shadow, shadow); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.018; l.shadow.camera.near = 0.2;
        set.add(l, l.target);
        return l;
      });
      // Lukisan mukanya tidak punya cahaya sendiri: gigi dan air mata ikut segelap kulitnya.
      const faces = (t: number, cast: OnStage) => { for (const h of cave!.cast ?? []) {
        const view = cast.actors.get(h.id)?.view; if (!view || stage.parked(h, t)) continue;
        const p = h.part('head', t), ahead = new T.Vector3(0, 0, 1).applyQuaternion(h.facing('head', t)), d = new T.Vector3(), sum = new T.Color(0.05, 0.05, 0.055), add = (l: T.Light, w: number) => { sum.r += l.color.r * w; sum.g += l.color.g * w; sum.b += l.color.b * w; };
        for (const l of points) { d.copy(l.position).sub(p); const far = d.length(); if (l.intensity <= 0 || far >= l.distance) continue; add(l, l.intensity * (1 - (far / l.distance) ** 4) ** 2 / Math.max(0.3, far ** l.decay) * (0.24 + 0.76 * Math.max(0, d.dot(ahead) / Math.max(0.01, far)))); }
        for (const l of cones) { d.copy(l.position).sub(p); const far = d.length(); if (l.intensity <= 0 || far >= l.distance) continue; add(l, l.intensity / far ** l.decay * (0.2 + 0.8 * Math.max(0, d.dot(ahead) / far)) * 0.6); }
        const top = Math.max(sum.r, sum.g, sum.b), k = Math.min(1, top) / top; view.face.mesh.material.color.setRGB(sum.r * k, sum.g * k, sum.b * k).lerp(new T.Color().setScalar(Math.min(1, top)), 0.35);
      } };
      return (t, cast) => {
        const on = <O>(list: Array<Lit<O>>) => list.filter((q) => t >= q.from && t < q.to), g = on(this.glows), b = on(this.beams);
        if (g.length > glows || b.length > beams) throw new Error(`Lampu film kurang di frame ${Math.round(t)}: butuh ${g.length} glow dan ${b.length} beam`);
        points.forEach((l, i) => {
          const q = g[i]?.o;
          l.intensity = q ? level(q.power, t, 1) : 0;
          if (!q) return;
          spot(q.at, t, l.position).add(zero); l.color.set(q.color ?? 0xffb566); l.distance = q.reach ?? 6; l.decay = q.decay ?? 1;
        });
        if (cave) {
          const lit: CaveLamp[] = []; points.forEach((l, i) => { const q = g[i]?.o, power = l.intensity * (q?.rock ?? 1); if (power > 1e-3) lit.push({ at: l.position, power, color: l.color, reach: l.distance, decay: l.decay }); });
          lightCave(board, lit, limbsOf((cave.cast ?? []).filter((h) => !stage.parked(h, t)), t), { explorer: 0, fill: level(cave.fill, t, 0.3), day: level(cave.day, t, 1) });
        }
        cones.forEach((l, i) => {
          const q = b[i]?.o;
          l.intensity = q ? level(q.power, t, 20) : 0;
          // Tanpa cahaya, peta bayangannya tidak perlu digambar ulang.
          l.shadow.autoUpdate = !!q && l.intensity > 0.001;
          if (!q) return;
          spot(q.at, t, l.position).add(zero); spot(q.aim, t, l.target.position).add(zero); l.target.updateMatrixWorld();
          l.color.set(q.color ?? 0xffc98a); l.distance = q.reach ?? 20; l.decay = q.decay ?? 1; l.angle = ((q.angle ?? 20) * Math.PI) / 180; l.penumbra = q.soft ?? 0.3;
          if (l.shadow.camera.near !== (q.near ?? 0.2)) { l.shadow.camera.near = q.near ?? 0.2; l.shadow.camera.updateProjectionMatrix(); }
        });
        if (cave) faces(t, cast);
      };
    });
  }
  /** Cahaya ke segala arah tanpa bayangan: api, lentera, pantulan dari dinding. */
  glow(from: number, to: number, o: GlowOpts) { this.glows.push({ from, to, o }); return this; }
  /**
   * Cahaya pengisi lembut yang ikut lensa, sedikit di atas dan di sampingnya, supaya muka yang membelakangi lampu tetap terbaca.
   * Selalu lebih lemah dari lampu utamanya, jadi sisi gelapnya tetap gelap.
   */
  fill(from: number, to: number, o: { color?: number; power?: Level; reach?: number; side?: number; up?: number } = {}) {
    const { show } = this.stage, side = o.side ?? -0.6, up = o.up ?? 0.45;
    return this.glow(from, to, {
      color: o.color ?? 0xa9bfe8, power: o.power ?? 0.5, reach: o.reach ?? 6, decay: 0.6, rock: 0,
      at: (t) => { const c = show.camera(t), x = c.at[0] - c.eye[0], z = c.at[2] - c.eye[2], n = Math.hypot(x, z) || 1; return [c.eye[0] - (z / n) * side, c.eye[1] + up, c.eye[2] + (x / n) * side]; },
    });
  }
  /** Kerucut cahaya berbayangan: matahari atau bulan lewat jendela, lentera penjaga di luar. */
  beam(from: number, to: number, o: BeamOpts) { this.beams.push({ from, to, o }); return this; }
}
