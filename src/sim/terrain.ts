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
  tag?: 'stair' | 'deck' | 'curb' | 'boulder' | 'boardwalk' | 'step' | 'porch' | 'pier' | 'floor' | 'hill';
}

export interface BoxPrim extends PrimBase {
  kind: 'box';
  hu: number; // setengah panjang sumbu lokal u
  hv: number; // setengah panjang sumbu lokal v
  h: number; // tinggi puncak (dasar di y = 0)
  /**
   * Dasar lempeng melayang (lantai 2, balkon). Bila diisi, lempeng ini hanya dihitung sebagai lantai
   * oleh karakter yang sudah berada di dekat ketinggiannya (refY ≥ h − LEVEL_TOL); yang berjalan di bawahnya
   * tetap memijak lantai bawah.
   */
  y0?: number;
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

/**
 * Medan analitik (gelombang gurun): tinggi = fn(x, z) di dalam persegi panjang [cx±hu, cz±hv] (yaw selalu 0).
 * Biaya O(1) per sampel — menggantikan ratusan kubah kecil.
 */
export interface FieldPrim extends PrimBase {
  kind: 'field';
  hu: number;
  hv: number;
  fn: (x: number, z: number, refY: number) => number;
}

export type Prim = BoxPrim | RampPrim | DomePrim | FieldPrim;

/** Ukuran sel indeks spasial (m) & margin solid untuk query lingkaran kecil. */
const GRID_CELL = 8;
const SOLID_MARGIN = 2.5;
const gridKey = (ix: number, iz: number) => (ix + 32768) * 65536 + (iz + 32768);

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

/**
 * Dinding padat (bangunan, tiang, pagar, tepi danau): TIDAK ikut height-field (kaki tidak pernah
 * "menapak" di atap), hanya mendorong badan & titik pendaratan kaki keluar dari tapaknya.
 * Tapak = persegi panjang berotasi dengan konvensi sumbu sama seperti Prim (u = lokal x, v = lokal z).
 */
export interface MovingFrame {
  x: number; z: number; yaw: number; parts: Solid[];
  roof?(x: number, z: number): number;
}

export interface Solid {
  climb?: 'fence' | 'box' | 'deck';
  frame?: MovingFrame;
  cx: number;
  cz: number;
  yaw: number;
  hu: number;
  hv: number;
  rad: number;
  /** tinggi dinding untuk oklusi kamera (0 = tidak menghalangi kamera, mis. tepi danau / tiang kecil) */
  h: number;
  /** id ruangan pemilik dinding: saat karakter di dalam ruangan ini, dindingnya tidak menghalangi kamera */
  room?: string;
  /** rentang tinggi tabrakan [y0, y1]: karakter hanya tertahan bila level kakinya berada di rentang ini */
  y0: number;
  y1: number;
}

/** Ruangan interior (tapak dalam + lantai & plafon). Kamera dibatasi tetap di dalam kotak ini. */
export interface Room {
  id: string;
  cx: number;
  cz: number;
  yaw: number;
  hu: number;
  hv: number;
  floor: number;
  ceil: number;
}

/** Lorong di bawah permukaan. Beberapa boleh bertumpuk: yang dipakai adalah yang memuat ketinggian kaki. */
export interface CaveLayer {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Lantai terendah dan atap tertinggi, untuk melewati pemeriksaan dengan cepat. */
  y0: number;
  y1: number;
  height: (x: number, z: number) => number | undefined;
  ceiling: (x: number, z: number) => number | undefined;
}
/** Lubang terbuka ke langit di tanah datar (sumuran). Tinggi 0 di luar bibirnya. */
export interface Pit {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  height: (x: number, z: number) => number;
}

/** Toleransi naik ke lempeng melayang: anak tangga teratas → lantai 2 (≤ 0.6 m). */
export const LEVEL_TOL = 0.6;

export interface CollideResult {
  x: number;
  z: number;
  /** normal dorong gabungan (menjauhi dinding); 0 bila tidak menabrak */
  nx: number;
  nz: number;
  hit: boolean;
  topY?: number;
}

export interface SurfaceProbe {
  y: number;
  kind: 'ground' | 'box' | 'ramp' | 'dome' | 'field';
  isSmooth: boolean;
  tag?: PrimBase['tag'];
}

export interface StepEdgeInfo {
  /** Jarak horizontal sepanjang vektor gerak dari titik asal scan ke bibir vertikal platform/anak tangga */
  dist: number;
  beforeY: number;
  afterY: number;
  deltaY: number;
  /** Panjang pijakan datar sesudah melewati bibir ini (mis. ~0.30m pada anak tangga vs >= 1.8m pada teras panjang) */
  treadLen: number;
}

export interface PathScanResult {
  hereY: number;
  hereSmooth: boolean;
  /** True bila jalur di depan adalah tanjakan/turunan mulus kontinu (`prosotan`/`ramp`/`dome`) tanpa undakan kotak */
  isSmoothSlope: boolean;
  /** True HANYA bila terdapat deretan >= 2 anak tangga sempit (< 0.52m) berturut-turut; FALSE pada teras/platform panjang! */
  isStaircase: boolean;
  edgeCount: number;
  firstEdge: StepEdgeInfo;
  secondEdge: StepEdgeInfo;
}

const emptyEdge = (): StepEdgeInfo => ({ dist: Infinity, beforeY: 0, afterY: 0, deltaY: 0, treadLen: 0 });
export const createPathScanResult = (): PathScanResult => ({
  hereY: 0,
  hereSmooth: false,
  isSmoothSlope: false,
  isStaircase: false,
  edgeCount: 0,
  firstEdge: emptyEdge(),
  secondEdge: emptyEdge(),
});

export class Terrain {
  /** Permukaan dasar analitik (boleh negatif, mis. pit tambang). Tanpa ini dasar = 0. Prim lain tetap digabung `max`. */
  baseFn: ((x: number, z: number) => number) | null = null;
  prims: Prim[] = [];
  solids: Solid[] = [];
  // Benda bergerak tidak masuk indeks statis atau raster navigasi.
  moving: MovingFrame[] = [];
  rooms: Room[] = [];
  /** penghubung antar-lantai: anak tangga pertama menuju ruangan atas `upper` */
  links: Array<{ upper: string; x: number; z: number }> = [];
  /**
   * Level acuan (tinggi kaki karakter yang sedang disimulasikan). Locomotion mengisinya tiap tick;
   * heightAt/collideCircle memakainya untuk memilih lantai & dinding di level yang benar.
   */
  refY = 0;
  /** Area mandiri dengan pintu masuk bersama grid utama (lembah, dataran di balik gunung). */
  districts: Array<{
    x0: number; z0: number; x1: number; z1: number; floor: number;
    maxNodes?: number;
    link: { x: number; z: number; y?: number }; accepts: (x: number, z: number, y: number) => boolean;
    /** Lantainya diambil dari lorong ini. */
    cave?: CaveLayer;
    /** Pintu lain yang langsung menyambung ke kawasan sebelahnya, selain `link`. */
    doors?: Array<{ x: number; z: number; y: number }>;
  }> = [];
  /** Lorong tambahan di ketinggian mana pun. */
  caves: CaveLayer[] = [];
  /** Lubang terbuka di tanah datar. */
  pits: Pit[] = [];
  /** Lapisan terpisah di bawah tanah, termasuk di bawah medan pegunungan. */
  underground?: { x0: number; z0: number; x1: number; z1: number; below: number;
    height: (x: number, z: number) => number | undefined;
    ceiling: (x: number, z: number) => number | undefined };
  /** Permukaan di bawah datum nol. Lantai positif seperti dek jembatan tetap menang. */
  basin?: { x0: number; z0: number; x1: number; z1: number; height: (x: number, z: number) => number };

  /**
   * Alur sungai yang MENCEKUNG permukaan tanah (bukit/medan/tanah datar, bukan platform box): dasar datar selebar
   * 2·halfBed sedalam `depth`, tebing melandai mulus sampai tepi atas 2·halfTop.
   */
  channels: Array<{ xs: Float32Array; zs: Float32Array; halfBed: number; halfTop: number; depth: number; x0: number; x1: number; z0: number; z1: number }> = [];

  /** Lorong yang memuat titik (x, z) untuk kaki atau mata setinggi y. */
  caveAt(x: number, z: number, y: number): { layer: CaveLayer; floor: number; roof: number } | undefined {
    for (const c of this.caves) {
      if (y > c.y1 || y < c.y0 - 6 || x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
      const roof = c.ceiling(x, z);
      if (roof === undefined || y > roof) continue;
      const floor = c.height(x, z)!;
      if (y >= floor - 6) return { layer: c, floor, roof };
    }
    return undefined;
  }
  /** Tinggi tanah di bawah datum nol: lembah atau lubang. 0 = tanah datar biasa. */
  sunkenAt(x: number, z: number): number {
    for (const p of this.pits) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.height(x, z);
    return this.basin ? this.basin.height(x, z) : 0;
  }

  /* ───────── indeks spasial (urutan indeks menaik → hasil identik dengan loop penuh) ───────── */
  private gridDirty = true;
  private gridPrimCount = -1;
  private gridSolidCount = -1;
  private primGrid = new Map<number, number[]>();
  private solidGrid = new Map<number, number[]>();
  private colState = { x: 0, z: 0 };

  private gridBuilt = false;

  private putGrid(grid: Map<number, number[]>, i: number, x0: number, z0: number, x1: number, z1: number) {
    const ix0 = Math.floor(x0 / GRID_CELL);
    const ix1 = Math.floor(x1 / GRID_CELL);
    const iz0 = Math.floor(z0 / GRID_CELL);
    const iz1 = Math.floor(z1 / GRID_CELL);
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iz = iz0; iz <= iz1; iz++) {
        const k = gridKey(ix, iz);
        const arr = grid.get(k);
        if (arr) arr.push(i);
        else grid.set(k, [i]);
      }
    }
  }
  /** Indeks baru selalu terbesar → push mempertahankan urutan menaik di tiap sel. */
  private indexPrim(i: number) {
    const p = this.prims[i];
    if (p.kind === 'field') this.putGrid(this.primGrid, i, p.cx - p.hu, p.cz - p.hv, p.cx + p.hu, p.cz + p.hv);
    else this.putGrid(this.primGrid, i, p.cx - p.rad, p.cz - p.rad, p.cx + p.rad, p.cz + p.rad);
  }
  private indexSolid(i: number) {
    const s = this.solids[i];
    const r = s.rad + SOLID_MARGIN;
    this.putGrid(this.solidGrid, i, s.cx - r, s.cz - r, s.cx + r, s.cz + r);
  }
  private rebuildGrid() {
    if (this.gridBuilt && !this.gridDirty && this.gridPrimCount === this.prims.length && this.gridSolidCount === this.solids.length) return;
    this.primGrid.clear();
    this.solidGrid.clear();
    for (let i = 0; i < this.prims.length; i++) this.indexPrim(i);
    for (let i = 0; i < this.solids.length; i++) this.indexSolid(i);
    this.gridBuilt = true;
    this.gridDirty = false;
    this.gridPrimCount = this.prims.length;
    this.gridSolidCount = this.solids.length;
  }
  private primsNear(x: number, z: number) {
    this.rebuildGrid();
    return this.primGrid.get(gridKey(Math.floor(x / GRID_CELL), Math.floor(z / GRID_CELL)));
  }
  private solidsNear(x: number, z: number) {
    this.rebuildGrid();
    return this.solidGrid.get(gridKey(Math.floor(x / GRID_CELL), Math.floor(z / GRID_CELL)));
  }

  /** y0..y1 = rentang tinggi tabrakan; default dari y0 setinggi h atau 2.7 m (perabot/tiang). */
  addSolid(cx: number, cz: number, w: number, d: number, yaw = 0, h = 0, room?: string, y0 = 0, y1?: number) {
    this.solids.push({ cx, cz, yaw, hu: w / 2, hv: d / 2, rad: Math.hypot(w, d) / 2, h, room, y0, y1: y1 ?? Math.max(h, y0 + 2.7) });
    if (this.gridBuilt) {
      this.indexSolid(this.solids.length - 1);
      this.gridSolidCount = this.solids.length;
    }
    return this;
  }

  addRoom(id: string, cx: number, cz: number, w: number, d: number, yaw: number, floor: number, ceil: number) {
    this.rooms.push({ id, cx, cz, yaw, hu: w / 2, hv: d / 2, floor, ceil });
    return this;
  }

  /** Ruangan yang memuat titik (x, z) pada level kaki y, atau null bila di luar ruangan. */
  roomInfoAt(x: number, z: number, y = this.refY): Room | null {
    let best: Room | null = null;
    for (const r of this.rooms) {
      if (y < r.floor - LEVEL_TOL || y > r.ceil) continue;
      const dx = x - r.cx;
      const dz = z - r.cz;
      const c = Math.cos(r.yaw);
      const s = Math.sin(r.yaw);
      if (Math.abs(dx * c - dz * s) <= r.hu && Math.abs(dx * s + dz * c) <= r.hv && (!best || r.floor > best.floor)) best = r;
    }
    return best;
  }
  roomAt(x: number, z: number, y = this.refY): string | null {
    return this.roomInfoAt(x, z, y)?.id ?? null;
  }

  /** Jarak sinar (dari dalam ruangan) sampai keluar kotak ruangan [tapak × lantai..plafon]. */
  roomExit(r: Room, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const c = Math.cos(r.yaw);
    const s = Math.sin(r.yaw);
    const rx = ox - r.cx;
    const rz = oz - r.cz;
    const axes: Array<[number, number, number, number]> = [
      [rx * c - rz * s, dx * c - dz * s, -r.hu, r.hu],
      [oy, dy, r.floor, r.ceil],
      [rx * s + rz * c, dx * s + dz * c, -r.hv, r.hv],
    ];
    let t = Infinity;
    for (const [o, d, lo, hi] of axes) {
      if (d > 1e-9) t = Math.min(t, (hi - o) / d);
      else if (d < -1e-9) t = Math.min(t, (lo - o) / d);
    }
    return Math.max(0, t);
  }

  private supportTop(s: Solid, x: number, z: number, y: number) {
    if (!s.climb || s.climb === 'fence' || y < s.y1 - 0.14) return -Infinity;
    const dx = x - s.cx, dz = z - s.cz;
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    return Math.abs(c * dx - sn * dz) <= s.hu && Math.abs(sn * dx + c * dz) <= s.hv ? s.y1 : -Infinity;
  }

  /** Apakah dinding padat s menahan karakter yang kakinya di ketinggian y. */
  solidActive(s: Solid, y: number) {
    return !(y + 0.5 < s.y0 || y > s.y1 - (s.climb ? 0.025 : 0.25));
  }

  /**
   * Jarak t terdekat (0..maxT) saat sinar o + t·dir (dir dinormalkan) BENAR-BENAR MASUK ke sisi depan dinding bangunan padat (`s.h >= 2.0`).
   *  - Mengabaikan dinding yang berada di belakang/samping asal sinar bila sinar sedang bergerak MENJAUHI dinding (`t0 <= 0.05` & keluar sebelum kamera),
   *    sehingga saat karakter mendekati/menyentuh tembok di depan atau sampingnya, kamera TIDAK PERNAH tersedot maju ke tembok!
   *  - Hanya dinding bangunan tinggi (`this.solids` dengan `s.h >= 2.0`) yang menghalangi kamera; dek platform rendah & tiang kecil diabaikan.
   */
  raycastSolids(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, skipRoom: string | null = null) {
    let best = maxT;
    const cave = this.underground;
    const inKarst = (x: number, y: number, z: number) => cave && y < cave.below && y < (cave.ceiling(x, z) ?? -Infinity) && y >= (cave.height(x, z) ?? -Infinity);
    const underground = inKarst(ox, oy, oz) || (cave && oy < cave.below && oy <= (cave.ceiling(ox, oz) ?? -Infinity)) || !!this.caveAt(ox, oz, oy);
    if (underground) {
      // Batasi kamera mengikuti penampang aktual. Arah keluar lewat mulut tetap terbuka.
      for (let t = .16; t <= maxT + .16; t += .16) {
        const x = ox + dx*t, z = oz + dz*t, y = oy + dy*t;
        const tube = this.caves.length ? this.caveAt(x, z, y) : undefined;
        if (tube ? y >= tube.floor : inKarst(x, y, z)) continue;
        // Udara terbuka di mulut gua, di balik air terjun, dan di dasar lubang.
        if (!tube && y > this.surfaceAt(x, z) && (!cave || z < cave.z0 || y > cave.below)) break;
        best = Math.min(best, t);
        break;
      }
    }
    const groups = [this.solids, ...this.moving.map(frame => frame.parts)];
    for (const solids of groups) for (const s of solids) {
      if (s.h < 2 && !(underground && s.h < 0)) continue;
      if (Math.abs(s.cx-ox) > best+s.rad || Math.abs(s.cz-oz) > best+s.rad) continue;
      if (skipRoom !== null && s.room === skipRoom) continue;
      const c = Math.cos(s.yaw);
      const sn = Math.sin(s.yaw);
      const rx = ox - s.cx;
      const rz = oz - s.cz;
      const ou = rx * c - rz * sn;
      const ov = rx * sn + rz * c;
      const du = dx * c - dz * sn;
      const dv = dx * sn + dz * c;
      let t0 = 0;
      let t1 = best;
      const slabs: Array<[number, number, number, number]> = [
        [ou, du, -s.hu, s.hu],
        [oy, dy, s.y0, s.h],
        [ov, dv, -s.hv, s.hv],
      ];
      let miss = false;
      for (const [o, d, lo, hi] of slabs) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) {
            miss = true;
            break;
          }
          continue;
        }
        let a = (lo - o) / d;
        let b = (hi - o) / d;
        if (a > b) [a, b] = [b, a];
        if (a > t0) t0 = a;
        if (b < t1) t1 = b;
        if (t0 > t1) {
          miss = true;
          break;
        }
      }
      if (!miss) {
        // Bila asal sinar kebetulan menyerempet tepi dalam dinding di dekat karakter (`t0 < 0.08`) tetapi sinar
        // langsung keluar menuju ruang terbuka (`t1 < 0.65`), dinding itu ada di sisi karakter, BUKAN menghalangi kamera!
        if (t0 < 0.08 && t1 < 0.65) continue;
        if (t0 < best) best = t0;
      }
    }
    return best;
  }

  /**
   * Dorong lingkaran (x,z,r) keluar dari semua dinding padat. 3 iterasi cukup untuk sudut dalam
   * (dua dinding bertemu). Deterministik: urutan solid tetap.
   */
  collideCircle(x: number, z: number, r: number, out: CollideResult = { x: 0, z: 0, nx: 0, nz: 0, hit: false }, y = this.refY) {
    const st = this.colState;
    st.x = x;
    st.z = z;
    let hit = false;
    const n = this.solids.length;
    const useGrid = r <= SOLID_MARGIN * 0.5;
    const lim2 = (SOLID_MARGIN - r) * (SOLID_MARGIN - r);
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const list = useGrid ? this.solidsNear(st.x, st.z) : undefined;
      if (useGrid) {
        // Hanya solid di sel indeks; bila titik terdorong melewati margin, lanjutkan loop penuh dari indeks berikutnya
        // (urutan & hasil identik dengan loop penuh).
        const ox = st.x;
        const oz = st.z;
        let from = -1;
        if (list) {
          for (let k = 0; k < list.length; k++) {
            const i = list[k];
            if (this.pushOutSolid(this.solids[i], r, y, st)) {
              hit = moved = true;
              const ex = st.x - ox;
              const ez = st.z - oz;
              if (ex * ex + ez * ez > lim2) {
                from = i + 1;
                break;
              }
            }
          }
        }
        if (from >= 0) {
          for (let i = from; i < n; i++) if (this.pushOutSolid(this.solids[i], r, y, st)) hit = moved = true;
        }
      } else {
        for (let i = 0; i < n; i++) if (this.pushOutSolid(this.solids[i], r, y, st)) hit = moved = true;
      }
      for (const frame of this.moving) {
        if (Math.abs(st.x - frame.x) > 10 + r || Math.abs(st.z - frame.z) > 10 + r) continue;
        for (const s of frame.parts) if (this.pushOutSolid(s, r, y, st)) hit = moved = true;
      }
      if (!moved) break;
    }
    out.x = st.x;
    out.z = st.z;
    const mx = st.x - x;
    const mz = st.z - z;
    const m = Math.hypot(mx, mz);
    out.nx = m > 1e-9 ? mx / m : 0;
    out.nz = m > 1e-9 ? mz / m : 0;
    out.hit = hit;
    return out;
  }

  /** Dorong titik st keluar dari satu solid (true bila terdorong). */
  private pushOutSolid(s: Solid, r: number, y: number, st: { x: number; z: number }) {
    if (!this.solidActive(s, y)) return false;
    const dx = st.x - s.cx;
    const dz = st.z - s.cz;
    const lim = s.rad + r;
    if (dx * dx + dz * dz > lim * lim) return false;
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    const u = dx * c - dz * sn;
    const v = dx * sn + dz * c;
    const qu = Math.max(-s.hu, Math.min(s.hu, u));
    const qv = Math.max(-s.hv, Math.min(s.hv, v));
    let du = u - qu;
    let dv = v - qv;
    const d2 = du * du + dv * dv;
    let nu: number;
    let nv: number;
    let pen: number;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2);
      if (d >= r) return false;
      nu = du / d;
      nv = dv / d;
      pen = r - d;
    } else {
      // pusat di dalam tapak: keluar lewat sisi terdekat
      const eu = s.hu - Math.abs(u);
      const ev = s.hv - Math.abs(v);
      if (eu < ev) {
        nu = u >= 0 ? 1 : -1;
        nv = 0;
        pen = eu + r;
      } else {
        nu = 0;
        nv = v >= 0 ? 1 : -1;
        pen = ev + r;
      }
    }
    du = nu * pen;
    dv = nv * pen;
    // lokal → dunia (invers rotasi u,v)
    st.x += du * c + dv * sn;
    st.z += -du * sn + dv * c;
    return true;
  }

  /**
   * Dorong silinder badan/kepala karakter (radius `r`) keluar dari sisi vertikal semua `BoxPrim`
   * yang tingginya melebihi `footY + maxStepUp`!
   *  - Di darat (`maxStepUp = GAIT.maxClimb = 0.55`): mencegah badan/kepala menembus dinding samping platform tinggi.
   *  - Di udara (`maxStepUp = 0.04`): mencegah bug "lompat nempel ke dinding samping lalu teleport naik ke atap platform tinggi"!
   */
  collideElevatedBoxes(
    x: number,
    z: number,
    r: number,
    footY: number,
    maxStepUp: number,
    out: CollideResult = { x: 0, z: 0, nx: 0, nz: 0, hit: false },
    bodyHeight = 1.68
  ): CollideResult {
    let px = x;
    let pz = z;
    let hit = false;
    let maxTopY = 0;
    const isAirCheck = maxStepUp < 0.25;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const localFloor = this.heightAt(px, pz, footY);
      for (let i = 0; i < this.prims.length; i++) {
        const p = this.prims[i];
        if (p.kind !== 'box' && p.kind !== 'ramp') continue;
        // Panggung di permukaan berdiri di datum nol. Yang berjalan di lorong di bawahnya tidak tertahan.
        if (p.h > 0 && footY + bodyHeight < 0) continue;

        const dx = px - p.cx;
        const dz = pz - p.cz;
        const lim = p.rad + r;
        if (dx * dx + dz * dz > lim * lim) continue;

        const c = Math.cos(p.yaw);
        const sn = Math.sin(p.yaw);
        const u = dx * c - dz * sn;
        const v = dx * sn + dz * c;
        const qu = Math.max(-p.hu, Math.min(p.hu, u));
        const qv = Math.max(-p.hv, Math.min(p.hv, v));

        let surfH: number;
        let customEffR: number | null = null;
        if (p.kind === 'box') {
          if (p.h <= footY + maxStepUp) continue;
          if (p.y0 !== undefined && footY + bodyHeight < p.y0 + 0.05) continue;
          if (p.tag === 'stair') {
            const inStairLane = Math.abs(v) <= p.hv + 0.05;
            const refStairY = Math.max(footY, localFloor);
            if (!isAirCheck && inStairLane && p.h <= refStairY + 0.85) {
              // Di darat saat meniti tangga: lewati anak tangga depan agar bisa melangkah naik mulus
              continue;
            }
            if (isAirCheck && inStairLane) {
              // Di udara di atas jalur tangga: gunakan radius inti mata kaki (0.06m) agar:
              //  1) Lompat dari bawah ke arah tangga TERTAHAN tepat di depan anak tangga yang lebih tinggi dari kaki (0% nembus!),
              //  2) Lompat dari platform atas turun ke tengah tangga MENDARAT tepat di anak tangga (lebar 30cm >> 6cm, 0% mental!).
              customEffR = 0.06;
            }
          }
          surfH = p.h;
        } else {
          // Dinding samping & belakang vertikal dari tanjakan (`RampPrim`): permukaan di `qu` yang jauh di atas kaki = dinding!
          if (Math.abs(u) <= p.hu + 0.02 && Math.abs(v) <= p.hv + 0.02 && footY >= evalRampHeight(qu, p.hu, p.h, p.smooth) - 0.58) {
            continue;
          }
          surfH = evalRampHeight(qu, p.hu, p.h, p.smooth);
          if (surfH <= footY + maxStepUp) continue;
        }

        const effR = customEffR ?? (surfH > footY + 0.55 ? r : Math.min(r, 0.18));
        let du = u - qu;
        let dv = v - qv;
        const d2 = du * du + dv * dv;
        let nu: number;
        let nv: number;
        let pen: number;
        if (d2 > 1e-12) {
          const d = Math.sqrt(d2);
          if (d >= effR) continue;
          nu = du / d;
          nv = dv / d;
          pen = effR - d;
        } else {
          const eu = p.hu - Math.abs(u);
          const ev = p.hv - Math.abs(v);
          if (eu < ev) {
            nu = u >= 0 ? 1 : -1;
            nv = 0;
            pen = eu + effR;
          } else {
            nu = 0;
            nv = v >= 0 ? 1 : -1;
            pen = ev + effR;
          }
        }
        du = nu * pen;
        dv = nv * pen;
        px += du * c + dv * sn;
        pz += -du * sn + dv * c;
        hit = moved = true;
        if (surfH > maxTopY) maxTopY = surfH;
      }
      if (!moved) break;
    }
    out.x = px;
    out.z = pz;
    const mx = px - x;
    const mz = pz - z;
    const m = Math.hypot(mx, mz);
    out.nx = m > 1e-9 ? mx / m : 0;
    out.nz = m > 1e-9 ? mz / m : 0;
    out.hit = hit;
    out.topY = maxTopY;
    return out;
  }

  add(p: Prim) {
    this.prims.push(p);
    if (this.gridBuilt) {
      this.indexPrim(this.prims.length - 1);
      this.gridPrimCount = this.prims.length;
    }
    return this;
  }

  addBox(cx: number, cz: number, w: number, d: number, h: number, yaw = 0, tag?: PrimBase['tag']) {
    return this.add({ kind: 'box', cx, cz, yaw, hu: w / 2, hv: d / 2, h, rad: Math.hypot(w, d) / 2, tag });
  }

  /** Lempeng melayang (lantai atas / balkon) dengan permukaan setinggi top dan dasar bottom. */
  addSlab(cx: number, cz: number, w: number, d: number, top: number, bottom: number, yaw = 0, tag?: PrimBase['tag']) {
    return this.add({ kind: 'box', cx, cz, yaw, hu: w / 2, hv: d / 2, h: top, y0: bottom, rad: Math.hypot(w, d) / 2, tag });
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
      // Tambah overlap tipis +0.015m antar-anak tangga agar bebas celah floating-point 0.00m
      this.addBox(sx + u * c, sz - u * s, tread + 0.015, width, (k + 1) * rise, yaw, 'stair');
    }
    return this;
  }

  /** Tinggi satu primitif di (x,z) (0 bila di luar tapaknya, atau lempeng melayang di atas level refY). */
  primHeight(p: Prim, x: number, z: number, refY = this.refY): number {
    if (p.kind === 'box' && p.y0 !== undefined && refY < p.h - LEVEL_TOL) return 0;
    const dx = x - p.cx;
    const dz = z - p.cz;
    if (p.kind === 'field') return Math.abs(dx) <= p.hu && Math.abs(dz) <= p.hv ? Math.max(0, p.fn(x, z, refY)) : 0;
    if (dx * dx + dz * dz > p.rad * p.rad) return 0;
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    const u = dx * c - dz * s;
    const v = dx * s + dz * c;
    if (p.kind === 'box') return Math.abs(u) <= p.hu && Math.abs(v) <= p.hv ? p.h : 0;
    if (p.kind === 'ramp') return Math.abs(u) <= p.hu && Math.abs(v) <= p.hv ? evalRampHeight(u, p.hu, p.h, p.smooth) : 0;
    const a = u / p.rx;
    const b = v / p.rz;
    const r2 = a * a + b * b;
    if (r2 >= 1.6) return 0;
    const w = rockWobble(Math.atan2(b, a), p.ph);
    const rho2 = r2 / (w * w);
    return rho2 < 1 ? p.h * rockProfile(Math.sqrt(rho2), p.flatExp ?? 0.6) : 0;
  }

  /** Permukaan terbuka di (x, z): tanah, lembah, atau dasar lubang, tanpa bangunan dan tanpa lorong di bawahnya. */
  surfaceAt(x: number, z: number): number {
    let best = this.baseFn ? this.baseFn(x, z) : 0;
    for (const i of this.primsNear(x, z) ?? []) {
      const p = this.prims[i];
      if (p.kind === 'field' || p.kind === 'dome') best = Math.max(best, this.primHeight(p, x, z, 0));
    }
    return best === 0 ? this.sunkenAt(x, z) : best;
  }

  /** Tinggi permukaan eksak di (x,z). Gabungan = nilai maksimum seluruh primitif. */
  heightAt(x: number, z: number, refY = this.refY): number {
    if (this.caves.length) {
      const cave = this.caveAt(x, z, refY);
      if (cave) return cave.floor;
    }
    if (this.underground && refY < this.underground.below) {
      const floor = this.underground.height(x, z);
      if (floor !== undefined && refY <= (this.underground.ceiling(x, z) ?? -Infinity)) return floor;
    }
    const carve = this.channels.length ? this.carveAt(x, z) : 0;
    let best = this.baseFn ? this.baseFn(x, z) : 0;
    let boxBest = -Infinity;
    const list = this.primsNear(x, z);
    if (list) {
      for (let k = 0; k < list.length; k++) {
        const p = this.prims[list[k]];
        const h = this.primHeight(p, x, z, refY);
        if (carve > 0 && p.kind === 'box') {
          if (h > boxBest && h > 0) boxBest = h;
        } else if (h > best) best = h;
      }
    }
    if (best === 0) best = this.sunkenAt(x, z);
    const near = this.solidsNear(x, z);
    if (near) for (const i of near) {
      const s = this.solids[i];
      if (s.climb) best = Math.max(best, this.supportTop(s, x, z, refY));
    }
    for (const frame of this.moving) {
      if (Math.abs(x - frame.x) > 10 || Math.abs(z - frame.z) > 10) continue;
      if (refY >= 4 && frame.roof) best = Math.max(best, frame.roof(x, z));
      for (const s of frame.parts) if (s.climb) best = Math.max(best, this.supportTop(s, x, z, refY));
    }
    return carve > 0 ? Math.max(boxBest, best - carve) : best;
  }

  /** Daftarkan alur sungai (polyline rapat). */
  addChannel(pts: ReadonlyArray<{ x: number; z: number }>, halfBed: number, halfTop: number, depth: number) {
    const xs = new Float32Array(pts.map((p) => p.x));
    const zs = new Float32Array(pts.map((p) => p.z));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
    }
    this.channels.push({ xs, zs, halfBed, halfTop, depth, x0: x0 - halfTop, x1: x1 + halfTop, z0: z0 - halfTop, z1: z1 + halfTop });
  }

  /** Kedalaman cekungan alur di (x, z) (0 = di luar alur). */
  carveAt(x: number, z: number): number {
    let out = 0;
    for (const c of this.channels) {
      if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
      let d2 = Infinity;
      for (let i = 0; i < c.xs.length - 1; i++) {
        const ax = c.xs[i], az = c.zs[i];
        const bx = c.xs[i + 1] - ax, bz = c.zs[i + 1] - az;
        const L2 = bx * bx + bz * bz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / L2));
        const ex = x - ax - bx * t, ez = z - az - bz * t;
        const e2 = ex * ex + ez * ez;
        if (e2 < d2) d2 = e2;
      }
      const d = Math.sqrt(d2);
      if (d >= c.halfTop) continue;
      const u = Math.max(0, Math.min(1, (d - c.halfBed) / (c.halfTop - c.halfBed)));
      const v = c.depth * (1 - u * u * (3 - 2 * u));
      if (v > out) out = v;
    }
    return out;
  }

  /** Tambah medan analitik (gelombang gurun) pada persegi panjang [x0..x1]×[z0..z1]. */
  addField(x0: number, z0: number, x1: number, z1: number, fn: FieldPrim['fn']) {
    const hu = (x1 - x0) / 2;
    const hv = (z1 - z0) / 2;
    return this.add({ kind: 'field', cx: x0 + hu, cz: z0 + hv, yaw: 0, hu, hv, rad: Math.hypot(hu, hv), fn });
  }

  /** Probe tipe permukaan pemenang di `(x, z)` (membedakan prosotan mulus `ramp`/`dome` vs kotak platform/tangga `box`). */
  probeSurface(
    x: number,
    z: number,
    refY = this.refY,
    out: SurfaceProbe = { y: 0, kind: 'ground', isSmooth: false }
  ): SurfaceProbe {
    const cave = this.caves.length ? this.caveAt(x, z, refY) : undefined;
    if (cave) {
      out.y = cave.floor;
      out.kind = 'field';
      out.isSmooth = true;
      out.tag = undefined;
      return out;
    }
    const base = this.baseFn ? this.baseFn(x, z) : 0;
    let best = base;
    let winner: Prim | null = null;
    const list = this.primsNear(x, z) ?? [];
    for (let k = 0; k < list.length; k++) {
      const p = this.prims[list[k]];
      const h = this.primHeight(p, x, z, refY);
      if (h > best) {
        best = h;
        winner = p;
      }
    }
    out.y = this.channels.length || this.basin || this.moving.length || this.solids.length ? this.heightAt(x, z, refY) : best;
    if (!winner || best <= base + 1e-4) {
      out.kind = 'ground';
      out.isSmooth = !!this.baseFn;
      out.tag = undefined;
    } else {
      out.kind = winner.kind;
      out.isSmooth = winner.kind === 'ramp' || winner.kind === 'dome' || winner.kind === 'field';
      out.tag = winner.tag;
    }
    return out;
  }

  private _probeTmp: SurfaceProbe = { y: 0, kind: 'ground', isSmooth: false };

  /**
   * Pemindai prediktif geometri platform & tanjakan di depan karakter (`0 .. maxDist`, bebas alokasi GC):
   *  - Mengenali prosotan mulus (`isSmoothSlope`) agar langkah & kecepatan 100% alami tanpa diperkecil.
   *  - Mengukur posisi eksak bibir platform/anak tangga (`dist` presisi ~0.5cm), beda tinggi (`deltaY`),
   *    dan panjang bidang setelah bibir (`treadLen`) sehingga platform panjang (`2.2m`) dibedakan tegas dari tangga sempit (`0.30m`)!
   */
  scanPathAhead(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    refY = this.refY,
    maxDist = 1.85,
    maxClimb = 0.55,
    out: PathScanResult = createPathScanResult()
  ): PathScanResult {
    const p0 = this.probeSurface(ox, oz, refY, this._probeTmp);
    out.hereY = p0.y;
    out.hereSmooth = p0.isSmooth;
    const startTagStair = p0.tag === 'stair';
    out.edgeCount = 0;
    out.isSmoothSlope = false;
    out.isStaircase = false;
    out.firstEdge.dist = Infinity;
    out.firstEdge.deltaY = 0;
    out.firstEdge.treadLen = 0;
    out.secondEdge.dist = Infinity;
    out.secondEdge.deltaY = 0;
    out.secondEdge.treadLen = 0;

    const STEP = 0.045;
    let prevS = 0;
    let prevY = p0.y;
    let prevSmooth = p0.isSmooth;
    let prevTag = p0.tag;
    let sawSmoothSlope = p0.kind === 'ramp';
    let stairTaggedEdges = startTagStair ? 1 : 0;
    let lastEdgeDist = 0;

    for (let s = STEP; s <= maxDist + 1e-4; s += STEP) {
      const px = ox + dx * s;
      const pz = oz + dz * s;
      const pr = this.probeSurface(px, pz, prevY + 0.3, this._probeTmp);
      let curY = pr.y;
      let curSmooth = pr.isSmooth;
      let curTag = pr.tag;
      // Abaikan atap dinding tinggi yang bukan undakan yang bisa dinaiki
      if (curY - prevY > maxClimb + 0.08) {
        curY = prevY;
        curSmooth = prevSmooth;
        curTag = prevTag;
      }

      if (pr.kind === 'ramp') sawSmoothSlope = true;
      const dy = curY - prevY;
      // Undakan diskrit nyata: lonjakan tinggi > 4.8cm pada batas permukaan non-ramp (atau keluar/masuk ujung prosotan curam)
      const isDiscreteEdge = Math.abs(dy) > 0.048 && !(prevSmooth && curSmooth);
      if (isDiscreteEdge) {
        // Perhalus jarak bibir `edgeS` hingga presisi ~0.5cm dengan 3 langkah bagi-dua
        let lo = prevS;
        let hi = s;
        for (let b = 0; b < 3; b++) {
          const mid = 0.5 * (lo + hi);
          const mh = this.heightAt(ox + dx * mid, oz + dz * mid, prevY + 0.3);
          const effMh = mh - prevY > maxClimb + 0.08 ? prevY : mh;
          if (Math.abs(effMh - prevY) < Math.abs(effMh - curY)) lo = mid;
          else hi = mid;
        }
        const edgeS = 0.5 * (lo + hi);
        if (out.edgeCount === 1) {
          out.firstEdge.treadLen = Math.max(0, edgeS - lastEdgeDist);
        } else if (out.edgeCount === 2) {
          out.secondEdge.treadLen = Math.max(0, edgeS - lastEdgeDist);
        }
        if (out.edgeCount === 0) {
          out.firstEdge.dist = edgeS;
          out.firstEdge.beforeY = prevY;
          out.firstEdge.afterY = curY;
          out.firstEdge.deltaY = dy;
          out.firstEdge.treadLen = maxDist - edgeS;
        } else if (out.edgeCount === 1) {
          out.secondEdge.dist = edgeS;
          out.secondEdge.beforeY = prevY;
          out.secondEdge.afterY = curY;
          out.secondEdge.deltaY = dy;
          out.secondEdge.treadLen = maxDist - edgeS;
        }
        if (prevTag === 'stair' || curTag === 'stair') stairTaggedEdges++;
        lastEdgeDist = edgeS;
        out.edgeCount++;
        if (out.edgeCount >= 3) break;
      }

      prevS = s;
      prevY = curY;
      prevSmooth = curSmooth;
      prevTag = curTag;
    }

    if (out.edgeCount === 0 && (sawSmoothSlope || Math.abs(prevY - p0.y) > 0.04)) {
      out.isSmoothSlope = true;
    }
    if (out.edgeCount >= 1) {
      const e1 = out.firstEdge;
      const e2 = out.secondEdge;
      const multiNarrowSteps =
        out.edgeCount >= 2 &&
        e1.treadLen < 0.52 &&
        e1.deltaY * e2.deltaY > 0 &&
        Math.abs(e1.deltaY) <= maxClimb &&
        Math.abs(e2.deltaY) <= maxClimb;
      out.isStaircase = multiNarrowSteps || (stairTaggedEdges > 0 && e1.treadLen < 0.52 && Math.abs(e1.deltaY) <= maxClimb);
    }
    return out;
  }
}
