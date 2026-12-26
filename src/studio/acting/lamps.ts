/**
 * Lampu film satu panggung: lentera, lampu minyak, api tungku, dan cahaya yang masuk lewat jendela. Lampunya sedikit dan jumlahnya
 * tetap sepanjang scene, lalu dipinjamkan ke cahaya yang sedang menyala, jadi menambah cahaya tidak menambah beban dan potongan
 * gambar tidak tersendat. Letak di ruang set, waktu dalam frame akting.
 *
 *   const lampu = new Lamps(stage, { glows: 3, beams: 1 });
 *   lampu.glow(f(0), f(200), { at: [1.2, 0.9, 0], color: 0xffb060, power: flicker(1.4, 3), reach: 6 });
 *   lampu.beam(f(0), f(200), { at: [-7, 2.2, 0], aim: [0, 1.4, 0], color: 0xffc27a, power: 30, angle: 14 });
 */
import * as T from 'three';
import type { V3 } from '../../sim/acting/human';
import type { AnyStage } from './stage';

type Spot3 = V3 | ((t: number) => T.Vector3 | V3);
type Level = number | ((t: number) => number);
export interface GlowOpts {
  at: Spot3; color?: number; power?: Level;
  /** Sampai sejauh ini cahayanya habis, meter. */
  reach?: number;
  /** Seberapa cepat meredup dengan jarak: 1 = lembut untuk ruangan, 2 = seperti sungguhan. */
  decay?: number;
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

export class Lamps {
  private glows: Array<Lit<GlowOpts>> = [];
  private beams: Array<Lit<BeamOpts>> = [];
  constructor(private stage: AnyStage, o: { glows?: number; beams?: number; shadow?: number } = {}) {
    const { glows = 3, beams = 1, shadow = 2048 } = o, zero = new T.Vector3(...stage.origin);
    stage.add((set) => {
      const points = Array.from({ length: glows }, () => { const l = new T.PointLight(0xffffff, 0, 6, 1); l.name = 'Film lamp'; set.add(l); return l; });
      const cones = Array.from({ length: beams }, () => {
        const l = new T.SpotLight(0xffffff, 0, 20, 0.4, 0.3, 1);
        l.name = 'Film beam'; l.castShadow = true;
        l.shadow.mapSize.set(shadow, shadow); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.018; l.shadow.camera.near = 0.2;
        set.add(l, l.target);
        return l;
      });
      return (t) => {
        const on = <O>(list: Array<Lit<O>>) => list.filter((q) => t >= q.from && t < q.to), g = on(this.glows), b = on(this.beams);
        if (g.length > glows || b.length > beams) throw new Error(`Lampu film kurang di frame ${Math.round(t)}: butuh ${g.length} glow dan ${b.length} beam`);
        points.forEach((l, i) => {
          const q = g[i]?.o;
          l.intensity = q ? level(q.power, t, 1) : 0;
          if (!q) return;
          spot(q.at, t, l.position).add(zero); l.color.set(q.color ?? 0xffb566); l.distance = q.reach ?? 6; l.decay = q.decay ?? 1;
        });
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
      color: o.color ?? 0xa9bfe8, power: o.power ?? 0.5, reach: o.reach ?? 6, decay: 0.6,
      at: (t) => { const c = show.camera(t), x = c.at[0] - c.eye[0], z = c.at[2] - c.eye[2], n = Math.hypot(x, z) || 1; return [c.eye[0] - (z / n) * side, c.eye[1] + up, c.eye[2] + (x / n) * side]; },
    });
  }
  /** Kerucut cahaya berbayangan: matahari atau bulan lewat jendela, lentera penjaga di luar. */
  beam(from: number, to: number, o: BeamOpts) { this.beams.push({ from, to, o }); return this; }
}
