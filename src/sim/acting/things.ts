/**
 * Benda lepas di film akting: yang melayang atau dilempar, menempel di kepala tokoh, menempel di lensa, karet, dan tali.
 * Letaknya fungsi dari waktu, jadi aman digeser maju mundur. `null` = tidak terlihat. Waktu dalam frame akting.
 */
import * as T from 'three';
import { toon } from '../../assets/toy';
import type { V3 } from './human';

export interface Place { p: T.Vector3; e?: V3; q?: T.Quaternion; s?: number | V3 }
export type At = (t: number) => Place | null;
export type Point = (t: number) => T.Vector3;
/** Karet di antara dua titik dunia. `sag` = melendut (m), `wave` = bergelombang (m), `r` = tebalnya (m). */
export interface Band { t0: number; t1: number; a: Point; b: Point; sag?: (t: number) => number; wave?: (t: number) => number; r?: number }
/** Tali yang diputar dua orang: `angle` = putarannya, `bow` = lengkungnya (m), `out` = arah ayunnya di lantai (+z). */
export interface Swing { a: Point; b: Point; angle: (t: number) => number; bow?: number; out?: T.Vector3 }

const UP = new T.Vector3(0, 1, 0), AHEAD = new T.Vector3(0, 0, 1);

/** Taruh benda di letaknya, atau sembunyikan. */
export function put(o: T.Object3D, at: Place | null) {
  o.visible = !!at;
  if (!at) return;
  o.position.copy(at.p);
  if (at.q) o.quaternion.copy(at.q);
  else o.rotation.set(...(at.e ?? ([0, 0, 0] as V3)));
  if (Array.isArray(at.s)) o.scale.set(...at.s);
  else o.scale.setScalar(at.s ?? 1);
}

/** Karet: tabung yang dibentuk ulang tiap frame, menipis saat diregang. */
function rubber() {
  const N = 26, M = 8, g = new T.BufferGeometry(), pos = new Float32Array((N + 1) * (M + 1) * 3), nor = new Float32Array(pos.length), idx: number[] = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setIndex(idx);
  const mesh = new T.Mesh(g, toon(0xc23b2c, { side: T.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const shape = (a: T.Vector3, b: T.Vector3, sag: number, wave: number, t: number, thick: number) => {
    const dir = b.clone().sub(a), len = dir.length(), side = dir.clone().cross(UP).normalize();
    if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    const r = thick / Math.sqrt(Math.max(0.6, len * 0.8)), p: T.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, calm = Math.sin(Math.PI * u);
      p.push(a.clone().addScaledVector(dir, u).addScaledVector(UP, -sag * 4 * u * (1 - u) + wave * Math.sin(u * 15 + t * 1.7) * calm).addScaledVector(side, wave * 0.7 * Math.cos(u * 11 + t * 1.3) * calm));
    }
    for (let i = 0; i <= N; i++) {
      const d = p[Math.min(N, i + 1)].clone().sub(p[Math.max(0, i - 1)]).normalize(), n1 = d.clone().cross(Math.abs(d.y) > 0.95 ? new T.Vector3(1, 0, 0) : UP).normalize(), n2 = d.clone().cross(n1);
      for (let k = 0; k <= M; k++) {
        const c = Math.cos((k / M) * Math.PI * 2), q = Math.sin((k / M) * Math.PI * 2), o = (i * (M + 1) + k) * 3, nx = n1.x * c + n2.x * q, ny = n1.y * c + n2.y * q, nz = n1.z * c + n2.z * q;
        pos.set([p[i].x + nx * r, p[i].y + ny * r, p[i].z + nz * r], o);
        nor.set([nx, ny, nz], o);
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  return { mesh, shape };
}

/** Benda di depan lensa: letaknya dihitung ulang tepat sebelum digambar, dari kamera mana pun yang sedang dipakai. */
function lensThing(o: T.Object3D) {
  const at = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3();
  o.visible = false;
  o.updateMatrixWorld(true);
  o.traverse((c) => {
    if (!(c instanceof T.Mesh)) return;
    const rel = c.matrixWorld.clone();
    c.frustumCulled = c.castShadow = c.receiveShadow = false;
    c.renderOrder = 900;
    c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    c.onBeforeRender = (_r, _s, cam) => { c.matrixWorld.multiplyMatrices(cam.matrixWorld, at).multiply(rel); };
  });
  return {
    o,
    put(p: Place | null) {
      o.visible = !!p;
      if (p) at.compose(p.p, q.setFromEuler(e.set(...(p.e ?? ([0, 0, 0] as V3)))), Array.isArray(p.s) ? s.set(...p.s) : s.setScalar(p.s ?? 1));
    },
  };
}

/**
 * Satu benda yang berpindah tangan: daftar siapa yang memegangnya dan kapan. Di luar itu bendanya tidak terlihat. Pemegang yang mulai
 * paling akhir yang berlaku, jadi yang lama tidak pernah menutupi yang baru.
 */
export class Handover {
  private list: Array<{ from: number; to: number; at: At }> = [];
  give(from: number, to: number, at: At) { this.list.push({ from, to, at }); return this; }
  at(t: number): Place | null { let now: { from: number; at: At } | undefined; for (const q of this.list) if (t >= q.from && t < q.to && (!now || q.from >= now.from)) now = q; return now ? now.at(t) : null; }
}

export class Things {
  private loose: Array<{ make: () => T.Object3D; at: At }> = [];
  private worn: Array<{ who: string; make: () => T.Object3D; at: At }> = [];
  private lens: Array<{ make: () => T.Object3D; at: At }> = [];
  private bands: Band[] = [];
  private swings: Swing[] = [];

  /** Benda lepas, letaknya di dunia. */
  prop = (make: () => T.Object3D, at: At) => void this.loose.push({ make, at });
  /** Benda yang berpindah tangan: `const koin = things.handover(silverDollar); koin.give(f(4), f(60), (t) => jack.held('R', t))`. */
  handover(make: () => T.Object3D) { const h = new Handover(); this.prop(make, (t) => h.at(t)); return h; }
  /** Menempel di kepala tokoh `who` (ruang kepala, meter sebelum skala). */
  wear = (who: string, make: () => T.Object3D, at: At) => void this.worn.push({ who, make, at });
  /** Menempel di lensa: ruang kamera, x kanan, y atas, z = minus jarak. */
  onLens = (make: () => T.Object3D, at: At) => void this.lens.push({ make, at });
  /** Karet dari `a` ke `b` selama [t0, t1). */
  band = (t0: number, t1: number, a: Point, b: Point, o: Pick<Band, 'sag' | 'wave' | 'r'> = {}) => void this.bands.push({ t0, t1, a, b, ...o });
  /** Tali lompat yang diputar dari `a` ke `b`. */
  swing = (s: Swing) => void this.swings.push(s);

  /** Buat semuanya di `set`. `head` = kepala tokoh yang sedang tampil. */
  build(set: T.Group) {
    const loose = this.loose.map((q) => { const o = q.make(); o.visible = false; set.add(o); return { o, at: q.at }; });
    const worn = this.worn.map((q) => ({ ...q, o: null as T.Object3D | null }));
    const bands = this.bands.map((r) => { const b = rubber(); set.add(b.mesh); return { ...b, r }; });
    const lens = this.lens.map((q) => { const l = lensThing(q.make()); set.add(l.o); return { l, at: q.at }; });
    const swings = this.swings.map((r) => { const m = new T.Mesh(new T.BufferGeometry(), toon(0xf3d9a0)); m.castShadow = true; m.frustumCulled = false; set.add(m); return { m, r }; });
    return {
      update(t: number, head: (who: string) => T.Object3D | undefined) {
        for (const p of loose) put(p.o, p.at(t));
        for (const c of lens) c.l.put(c.at(t));
        for (const w of worn) {
          const at = head(w.who);
          if (!at) continue;
          if (!w.o || w.o.parent !== at) { w.o ??= w.make(); at.add(w.o); }
          put(w.o, w.at(t));
        }
        for (const { mesh, shape, r } of bands) { mesh.visible = t >= r.t0 && t < r.t1; if (mesh.visible) shape(r.a(t), r.b(t), r.sag?.(t) ?? 0, r.wave?.(t) ?? 0, t, r.r ?? 0.0125); }
        for (const { m, r } of swings) {
          const a = r.a(t), b = r.b(t), s = r.angle(t), high = r.bow ?? 0.72, out = r.out ?? AHEAD;
          const pts = Array.from({ length: 11 }, (_, k) => { const u = k / 10, bow = high * 4 * u * (1 - u); return a.clone().lerp(b, u).addScaledVector(UP, Math.cos(s) * bow).addScaledVector(out, Math.sin(s) * bow); });
          m.geometry.dispose();
          m.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 26, 0.013, 6);
        }
      },
      /** Yang menempel di badan tokoh dilepas, kalau tidak tertinggal saat skripnya dimuat ulang. */
      release() { for (const w of worn) w.o?.removeFromParent(); },
    };
  }
}
