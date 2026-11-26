/**
 * terrain.ts — Cara MENGUKUR TINGGI PLATFORM (tangga berundak, tanjakan halus Hermite, batu).
 *
 * ── Keputusan desain: height-field ANALITIK, bukan raycast ke mesh ─────────────────────────────
 * Opsi yang dipertimbangkan:
 *  (1) Raycast ke arah bawah terhadap mesh scene (THREE.Raycaster).
 *      ✗ bergantung pada scene-graph/GPU-buffer & urutan traversal, mahal bila dipanggil puluhan kali
 *        per tick (kita butuh banyak sampel per kaki), dan tak bisa jalan "headless" untuk AI sutradara.
 *  (2) Grid heightmap hasil rasterisasi.
 *      ✗ tepi anak tangga jadi miring/aliasing sesuai resolusi grid, menambah error kuantisasi.
 *  (3) Fungsi tinggi analitik per-primitif: h(x,z) = max_i h_i(x,z)           ← DIPILIH
 *      ✓ Eksak (sisi anak tangga benar-benar vertikal, tanjakan Hermite C¹ mulus di kedua ujung).
 *      ✓ Fungsi murni dari (x,z): input sama → output sama. Tidak ada state, tidak ada acak,
 *        tidak tergantung frame-rate → 100% DETERMINISTIK.
 *      ✓ Murah (O(jumlah primitif dekat), ada bounding-circle culling) sehingga bisa dipanggil
 *        ratusan kali per tick untuk: tinggi pendaratan kaki, lintasan ayunan kaki, tinggi badan.
 *      ✓ Mesh visual dibangun dari data primitif YANG SAMA (lihat world.ts) sehingga yang
 *        terlihat = yang diukur hingga sub-milimeter.
 *
 * Cara pakai oleh locomotion: kaki mengukur tinggi tanah di titik pendaratan (dan di 5 titik
 * sepanjang lintasan ayunan agar tidak menembus bibir anak tangga). Badan lalu naik mengikuti tinggi
 * tumpuan kaki yang di-spring kritis, bukan tinggi tanah mentah di bawah badan — hasilnya mulus.
 */

export interface PrimBase {
  cx: number;
  cz: number;
  yaw: number;
  /** radius lingkaran pembatas (untuk culling cepat) */
  rad: number;
  /** penanda visual opsional (misal anak tangga diberi garis bibir tangga) */
  tag?: 'stair' | 'deck' | 'curb' | 'boulder';
}

export interface BoxPrim extends PrimBase {
  kind: 'box';
  hu: number; // setengah panjang sumbu lokal u
  hv: number; // setengah panjang sumbu lokal v
  h: number; // tinggi puncak (dasar di y = 0)
}

export interface RampPrim extends PrimBase {
  kind: 'ramp';
  hu: number;
  hv: number;
  h: number; // tinggi di ujung u = +hu (ujung u = −hu setinggi 0)
  /** true = kurva Hermite S(t) = 3t² − 2t³ (sambungan bawah & atas mulus tanpa patahan sudut) */
  smooth?: boolean;
}

export interface DomePrim extends PrimBase {
  kind: 'dome';
  rx: number;
  rz: number;
  h: number;
  ph: number; // fase "kekasaran" tepi batu (deterministik)
  /** eksponen kerataan puncak batu (default 0.6 kubah; 0.32 = batu pijakan berpuncak rata) */
  flatExp?: number;
}

export type Prim = BoxPrim | RampPrim | DomePrim;

/** Faktor radius tak-bulat batu: 1 + 0.14·sin(3θ+φ) + 0.08·sin(5θ+2φ) → bentuk batu organik deterministik. */
export const rockWobble = (theta: number, ph: number) =>
  1 + 0.14 * Math.sin(3 * theta + ph) + 0.08 * Math.sin(5 * theta + 2 * ph);

/** Profil tinggi batu pada radius-efektif ρ∈[0,1]: h·(1−ρ²)^exp (puncak rata untuk pijakan, tepi curam alami). */
export const rockProfile = (rho: number, flatExp = 0.6) => Math.pow(Math.max(0, 1 - rho * rho), flatExp);

/** Profil tinggi tanjakan sepanjang u ∈ [−hu, +hu]: linear atau kurva Hermite C¹ (3t² − 2t³). */
export function evalRampHeight(u: number, hu: number, h: number, smooth = true): number {
  const t = Math.max(0, Math.min(1, (u + hu) / (2 * hu)));
  return smooth ? h * t * t * (3 - 2 * t) : h * t;
}

export class Terrain {
  prims: Prim[] = [];

  add(p: Prim) {
    this.prims.push(p);
    return this;
  }

  addBox(cx: number, cz: number, w: number, d: number, h: number, yaw = 0, tag?: PrimBase['tag']) {
    return this.add({ kind: 'box', cx, cz, yaw, hu: w / 2, hv: d / 2, h, rad: Math.hypot(w, d) / 2, tag });
  }

  addRamp(cx: number, cz: number, len: number, width: number, h: number, yaw = 0, smooth = true) {
    return this.add({
      kind: 'ramp',
      cx,
      cz,
      yaw,
      hu: len / 2,
      hv: width / 2,
      h,
      smooth,
      rad: Math.hypot(len, width) / 2,
    });
  }

  addDome(
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    h: number,
    yaw = 0,
    ph = 0,
    flatExp = 0.6,
    tag?: PrimBase['tag']
  ) {
    return this.add({ kind: 'dome', cx, cz, yaw, rx, rz, h, ph, flatExp, rad: Math.max(rx, rz) * 1.3, tag });
  }

  /**
   * Tangga berundak: n anak tangga; tiap anak tangga = kotak dari tanah sampai (k+1)·rise.
   * Naik ke arah +u (sesuai yaw). (sx,sz) = titik awal tepi bawah tangga.
   */
  addStairs(sx: number, sz: number, yaw: number, n: number, rise: number, tread: number, width: number) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * tread;
      // local → world: x = u·cosθ , z = −u·sinθ
      this.addBox(sx + u * c, sz - u * s, tread, width, (k + 1) * rise, yaw, 'stair');
    }
    return this;
  }

  /** Tinggi permukaan eksak di (x,z). Gabungan = nilai maksimum seluruh primitif. */
  heightAt(x: number, z: number): number {
    let best = 0;
    for (let i = 0; i < this.prims.length; i++) {
      const p = this.prims[i];
      const dx = x - p.cx;
      const dz = z - p.cz;
      if (dx * dx + dz * dz > p.rad * p.rad) continue;
      const c = Math.cos(p.yaw);
      const s = Math.sin(p.yaw);
      const u = dx * c - dz * s;
      const v = dx * s + dz * c;
      let h = 0;
      if (p.kind === 'box') {
        if (Math.abs(u) <= p.hu && Math.abs(v) <= p.hv) h = p.h;
      } else if (p.kind === 'ramp') {
        if (Math.abs(u) <= p.hu && Math.abs(v) <= p.hv) h = evalRampHeight(u, p.hu, p.h, p.smooth);
      } else {
        const a = u / p.rx;
        const b = v / p.rz;
        const r2 = a * a + b * b;
        if (r2 < 1.6) {
          const w = rockWobble(Math.atan2(b, a), p.ph);
          const rho2 = r2 / (w * w);
          if (rho2 < 1) h = p.h * rockProfile(Math.sqrt(rho2), p.flatExp ?? 0.6);
        }
      }
      if (h > best) best = h;
    }
    return best;
  }
}
