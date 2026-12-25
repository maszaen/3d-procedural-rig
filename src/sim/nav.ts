/**
 * nav.ts — Pencarian jalan (A*) di grid 0.5 m yang dibangun dari Terrain yang sama dengan fisika.
 *
 *  - Sel terblokir = tapak dinding padat yang diperbesar radius badan (BODY_R) + sedikit margin.
 *  - Antar-sel bertetangga tidak boleh beda tinggi > MAX_STEP (lebih tinggi = dinding/tebing).
 *  - 8 arah tanpa memotong sudut; hasil diluruskan (string-pulling dengan cek garis pandang di grid),
 *    jadi karakter berjalan lurus antar-tikungan, bukan zig-zag per sel.
 * Deterministik: grid & urutan ekspansi tetap untuk input yang sama.
 */
import { Terrain, Room, type CaveLayer } from './terrain';

const CELL = 0.5;
const MAX_STEP = 0.45;
const SQRT2 = Math.SQRT2;
/**
 * Radius inflasi grid (< BODY_R): pintu 1.1 m tetap menyisakan ≥ 1 baris sel bebas.
 * Badan yang menyerempet kusen tetap ditahan oleh tabrakan lingkaran BODY_R.
 */
export const NAV_R = 0.24;
/** Badan utuh (BODY_R 0.37) plus sedikit ruang. Sel yang lebih mepet dari ini "sempit": boleh dilewati, tapi mahal. */
const ROOMY_R = 0.45;
const TIGHT_COST = 2.5;
/** Titik awal dan tujuan boleh mepet dinding sejauh ini. */
const TIGHT_END = 0.8;

export interface NavBounds {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export class NavGrid {
  readonly nx: number;
  readonly nz: number;
  readonly x0: number;
  readonly z0: number;
  private blocked: Uint8Array;
  /** Muat dilewati, tapi badan menyerempet dinding. Dihindari selama ada jalan lain. */
  private tight: Uint8Array;
  /** Sel yang tingginya belum dihitung. */
  private later: Uint8Array;
  private readonly fields: Terrain['prims'];
  private h: Float32Array;
  /* buffer A* (dipakai ulang) */
  private g: Float32Array;
  private parent: Int32Array;
  private stamp: Uint32Array;
  private closed: Uint32Array;
  private gen = 0;
  private heap: Int32Array;
  private heapF: Float32Array;
  private heapN = 0;

  /** refY = level grid (0 = tanah; lantai 2 = tinggi lantainya) */
  constructor(private readonly terrain: Terrain, b: NavBounds, bodyR: number, private readonly refY = 0, private readonly nodeBudget = 150000, tube?: CaveLayer) {
    this.x0 = b.x0;
    this.z0 = b.z0;
    this.nx = Math.ceil((b.x1 - b.x0) / CELL);
    this.nz = Math.ceil((b.z1 - b.z0) / CELL);
    const n = this.nx * this.nz;
    this.blocked = new Uint8Array(n);
    this.tight = new Uint8Array(n);
    this.later = new Uint8Array(n);
    this.h = new Float32Array(n);
    this.g = new Float32Array(n);
    this.parent = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.heap = new Int32Array(n);
    this.heapF = new Float32Array(n);

    // 1) tinggi lantai = maks per-primitif, dihitung hanya di sel dalam AABB primitif itu (sisanya tanah = 0)
    // Hamparan luas (gurun, rawa, lembah) punya jutaan sel, padahal satu perjalanan hanya menyentuh sebagian kecil:
    // tingginya dihitung saat selnya pertama kali dipakai.
    this.fields = terrain.prims.filter((p) => p.kind === 'field');
    for (const p of terrain.prims) {
      // AABB ketat untuk kotak/tanjakan berotasi (lingkaran pembatas jalur panjang terlalu boros)
      let ex = p.rad;
      let ez = p.rad;
      if (p.kind !== 'dome') {
        const c = Math.abs(Math.cos(p.yaw));
        const sn = Math.abs(Math.sin(p.yaw));
        ex = p.hu * c + p.hv * sn + CELL;
        ez = p.hu * sn + p.hv * c + CELL;
      }
      if (p.kind === 'field') {
        this.forCells(p.cx - ex, p.cz - ez, p.cx + ex, p.cz + ez, (i) => (this.later[i] = 1));
        continue;
      }
      this.forCells(p.cx - ex, p.cz - ez, p.cx + ex, p.cz + ez, (i) => {
        const cx = this.x0 + ((i % this.nx) + 0.5) * CELL;
        const cz = this.z0 + (Math.floor(i / this.nx) + 0.5) * CELL;
        const h = terrain.primHeight(p, cx, cz, refY);
        if (h > this.h[i]) this.h[i] = h;
      });
    }

    // Lembah dan gua. Ketinggiannya juga memilih dinding yang aktif.
    for (const low of [terrain.basin, ...terrain.pits]) if (low) this.forCells(low.x0, low.z0, low.x1, low.z1, (i) => (this.later[i] = 1));

    const cave = tube ?? terrain.underground;
    if (cave && (tube || refY < terrain.underground!.below)) this.forCells(cave.x0, cave.z0, cave.x1, cave.z1, i => {
      const floor = cave.height(this.x0 + (i % this.nx + .5) * CELL,
        this.z0 + (Math.floor(i / this.nx) + .5) * CELL);
      this.later[i] = 0;
      if (floor === undefined) this.blocked[i] = 1;
      else this.h[i] = floor;
    });

    // 2) dinding padat diperbesar radius badan
    const inflate = bodyR + 0.02;
    for (const s of terrain.solids) {
      const c = Math.cos(s.yaw);
      const sn = Math.sin(s.yaw);
      const hu = s.hu + ROOMY_R;
      const hv = s.hv + ROOMY_R;
      const ex = Math.abs(hu * c) + Math.abs(hv * sn);
      const ez = Math.abs(hu * sn) + Math.abs(hv * c);
      this.forCells(s.cx - ex, s.cz - ez, s.cx + ex, s.cz + ez, (i) => {
        if (this.blocked[i]) return;
        const px = this.x0 + ((i % this.nx) + 0.5) * CELL - s.cx;
        const pz = this.z0 + (Math.floor(i / this.nx) + 0.5) * CELL - s.cz;
        const u = px * c - pz * sn;
        const v = px * sn + pz * c;
        // persegi panjang bersudut membulat (jarak ke kotak asli ≤ inflate)
        const du = Math.max(0, Math.abs(u) - s.hu);
        const dv = Math.max(0, Math.abs(v) - s.hv);
        const d2 = du * du + dv * dv;
        if (d2 > ROOMY_R * ROOMY_R || !terrain.solidActive(s, this.heightOf(i))) return;
        if (d2 <= inflate * inflate) this.blocked[i] = 1;
        else this.tight[i] = 1;
      });
    }
    // 3) kaki panggung, peti, dan tebing: badan ikut tertahan di tepinya
    for (let c = 0; c < n; c++) {
      if (!(this.h[c] > MAX_STEP)) continue;
      for (const k of [c - 1, c + 1, c - this.nx, c + this.nx]) if (k >= 0 && k < n && this.h[c] - this.h[k] > MAX_STEP) this.tight[k] = 1;
    }
  }

  private heightOf(i: number) {
    if (!this.later[i]) return this.h[i];
    this.later[i] = 0;
    const { x, z } = this.center(i);
    let h = this.h[i];
    for (const p of this.fields) h = Math.max(h, this.terrain.primHeight(p, x, z, this.refY));
    // Nol di luar primitif bukan lantai yang menutupi lembah.
    if (h === 0) h = this.terrain.sunkenAt(x, z);
    return (this.h[i] = h);
  }

  private forCells(ax: number, az: number, bx: number, bz: number, fn: (i: number) => void) {
    const i0 = Math.max(0, Math.floor((ax - this.x0) / CELL));
    const i1 = Math.min(this.nx - 1, Math.floor((bx - this.x0) / CELL));
    const j0 = Math.max(0, Math.floor((az - this.z0) / CELL));
    const j1 = Math.min(this.nz - 1, Math.floor((bz - this.z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * this.nx + i);
  }

  private cellOf(x: number, z: number) {
    const i = Math.floor((x - this.x0) / CELL);
    const j = Math.floor((z - this.z0) / CELL);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    return j * this.nx + i;
  }
  private center(c: number) {
    return { x: this.x0 + ((c % this.nx) + 0.5) * CELL, z: this.z0 + (Math.floor(c / this.nx) + 0.5) * CELL };
  }

  /** Sel bebas terdekat (BFS terbatas) — untuk titik awal/tujuan yang mepet dinding. */
  private nearestFree(c: number, maxR = 6) {
    if (c < 0) return -1;
    if (!this.blocked[c]) return c;
    const ci = c % this.nx;
    const cj = Math.floor(c / this.nx);
    for (let r = 1; r <= maxR; r++) {
      let best = -1;
      let bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
          const k = j * this.nx + i;
          const d = di * di + dj * dj;
          if (!this.blocked[k] && d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  private passable(a: number, b: number) {
    return !this.blocked[b] && Math.abs(this.heightOf(a) - this.heightOf(b)) <= MAX_STEP;
  }

  /** Garis pandang di grid (supercover) antara dua titik dunia: semua sel yang dilewati bebas, landai, dan lega. */
  lineClear(ax: number, az: number, bx: number, bz: number) {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / (CELL * 0.35)));
    let prev = this.cellOf(ax, az);
    if (prev < 0) return false;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const c = this.cellOf(ax + dx * t, az + dz * t);
      if (c < 0) return false;
      if (c !== prev) {
        if (!this.passable(prev, c)) return false;
        if (this.tight[c] && t * len > TIGHT_END && (1 - t) * len > TIGHT_END) return false;
        // langkah diagonal: dua sel sisi juga harus bebas (tidak menyerempet sudut)
        const pi = prev % this.nx;
        const ci = c % this.nx;
        if (pi !== ci && Math.floor(prev / this.nx) !== Math.floor(c / this.nx)) {
          const s1 = Math.floor(prev / this.nx) * this.nx + ci;
          const s2 = Math.floor(c / this.nx) * this.nx + pi;
          if (this.blocked[s1] || this.blocked[s2]) return false;
        }
        prev = c;
      }
    }
    return true;
  }

  private push(c: number, f: number) {
    let i = this.heapN++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.heapF[p] <= f) break;
      this.heap[i] = this.heap[p];
      this.heapF[i] = this.heapF[p];
      i = p;
    }
    this.heap[i] = c;
    this.heapF[i] = f;
  }
  private pop() {
    const top = this.heap[0];
    const lastC = this.heap[--this.heapN];
    const lastF = this.heapF[this.heapN];
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= this.heapN) break;
      if (m + 1 < this.heapN && this.heapF[m + 1] < this.heapF[m]) m++;
      if (this.heapF[m] >= lastF) break;
      this.heap[i] = this.heap[m];
      this.heapF[i] = this.heapF[m];
      i = m;
    }
    this.heap[i] = lastC;
    this.heapF[i] = lastF;
    return top;
  }

  /**
   * Jalur dari (sx,sz) ke (tx,tz). Hasil: titik-titik belok (tanpa titik awal), titik terakhir = tujuan
   * (atau titik bebas terdekat). null bila tidak terjangkau / di luar grid. maxNodes membatasi biaya.
   */
  findPath(sx: number, sz: number, tx: number, tz: number, maxNodes = this.nodeBudget): Array<{ x: number; z: number }> | null {
    const s = this.nearestFree(this.cellOf(sx, sz));
    const t = this.nearestFree(this.cellOf(tx, tz));
    if (s < 0 || t < 0) return null;
    const goal = t === this.cellOf(tx, tz) ? { x: tx, z: tz } : this.center(t);
    if (this.lineClear(sx, sz, goal.x, goal.z)) return [goal];

    const gen = ++this.gen;
    const nx = this.nx;
    const ti = t % nx;
    const tj = Math.floor(t / nx);
    const heur = (c: number) => {
      const dx = Math.abs((c % nx) - ti);
      const dz = Math.abs(Math.floor(c / nx) - tj);
      return (dx + dz + (SQRT2 - 2) * Math.min(dx, dz)) * 1.001;
    };
    this.heapN = 0;
    this.g[s] = 0;
    this.stamp[s] = gen;
    this.parent[s] = -1;
    this.push(s, heur(s));
    let expanded = 0;
    let found = false;
    while (this.heapN > 0) {
      const c = this.pop();
      if (this.closed[c] === gen) continue;
      this.closed[c] = gen;
      if (c === t) {
        found = true;
        break;
      }
      if (++expanded > maxNodes) break;
      const ci = c % nx;
      const cj = Math.floor(c / nx);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= nx || j >= this.nz) continue;
          const k = j * nx + i;
          if (this.closed[k] === gen || !this.passable(c, k)) continue;
          if (di !== 0 && dj !== 0 && (this.blocked[cj * nx + i] || this.blocked[j * nx + ci])) continue;
          const ng = this.g[c] + (di !== 0 && dj !== 0 ? SQRT2 : 1) + (this.tight[k] ? TIGHT_COST : 0);
          if (this.stamp[k] === gen && ng >= this.g[k]) continue;
          this.stamp[k] = gen;
          this.g[k] = ng;
          this.parent[k] = c;
          this.push(k, ng + heur(k));
        }
      }
    }
    if (!found) return null;

    // rekonstruksi + pelurusan
    const cells: number[] = [];
    for (let c = t; c !== -1; c = this.parent[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => this.center(c));
    pts[pts.length - 1] = goal;
    const out: Array<{ x: number; z: number }> = [];
    let ax = sx;
    let az = sz;
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.lineClear(ax, az, pts[j].x, pts[j].z)) j--;
      out.push(pts[j]);
      ax = pts[j].x;
      az = pts[j].z;
      i = j;
    }
    if (out.length === 0) out.push(goal);
    return out;
  }
}

/**
 * Pencarian jalan antar-lantai: satu grid tanah + satu grid kecil per lantai atas.
 * Lantai dihubungkan di anak tangga pertama (Terrain.links), yang bisa dicapai dari kedua grid.
 */
export class NavSystem {
  readonly ground: NavGrid;
  readonly levels: Array<{
    grid: NavGrid; link: { x: number; z: number; y?: number }; b: NavBounds;
    room?: Room; accepts?: (x: number, z: number, y: number) => boolean; doors?: Array<{ x: number; z: number; y: number }>;
  }> = [];
  private terrain: Terrain;

  constructor(terrain: Terrain, bounds: NavBounds, bodyR: number) {
    this.terrain = terrain;
    this.ground = new NavGrid(terrain, bounds, bodyR, 0);
    for (const l of terrain.links) {
      const room = terrain.rooms.find((r) => r.id === l.upper);
      if (!room) continue;
      const c = Math.abs(Math.cos(room.yaw));
      const s = Math.abs(Math.sin(room.yaw));
      const ex = room.hu * c + room.hv * s + 4;
      const ez = room.hu * s + room.hv * c + 4;
      const b = { x0: room.cx - ex, z0: room.cz - ez, x1: room.cx + ex, z1: room.cz + ez };
      this.levels.push({ room, grid: new NavGrid(terrain, b, bodyR, room.floor), link: { x: l.x, z: l.z }, b });
    }
    for (const b of terrain.districts) {
      if (b.link.x < bounds.x0 || b.link.x >= bounds.x1 || b.link.z < bounds.z0 || b.link.z >= bounds.z1) continue;
      this.levels.push({ b, grid: new NavGrid(terrain, b, bodyR, b.floor, b.maxNodes ?? 300000, b.cave), link: b.link, accepts: b.accepts, doors: b.doors });
    }
  }

  /** Garis lurus (x,z)→(bx,bz) di level y bebas dinding & tanpa beda tinggi curam (untuk memotong titik belok). */
  segmentClear(x: number, z: number, y: number, bx: number, bz: number) {
    const l = this.levelOf(x, z, y);
    return (l < 0 ? this.ground : this.levels[l].grid).lineClear(x, z, bx, bz);
  }

  /** Indeks lantai atas atau kawasan dengan akses khusus, −1 = grid utama. */
  levelOf(x: number, z: number, y: number) {
    for (let i = 0; i < this.levels.length; i++) {
      const L = this.levels[i];
      if (x < L.b.x0 || x > L.b.x1 || z < L.b.z0 || z > L.b.z1) continue;
      if (L.accepts?.(x, z, y)) return i;
      if (L.room && Math.abs(y - L.room.floor) <= 0.9 && this.terrain.heightAt(x, z, L.room.floor) > L.room.floor - 0.7) return i;
    }
    return -1;
  }

  /**
   * Jalur (sx,sz,sy) → (tx,tz,ty). ty tidak diisi = tetap di lantai yang sama bila tujuan berada di wilayah
   * lantai itu, selain itu di tanah. Hasil: titik belok (tanpa titik awal), titik terakhir = tujuan.
   */
  findPath(sx: number, sz: number, sy: number, tx: number, tz: number, ty?: number): Array<{x: number; z: number}> | null {
    const ls = this.levelOf(sx, sz, sy);
    let lt: number;
    if (ty === undefined) {
      const same = ls >= 0 && this.levelOf(tx, tz, sy) === ls;
      const target = same ? ls : this.levelOf(tx, tz, this.terrain.heightAt(tx, tz, 0));
      lt = same || this.levels[target]?.accepts ? target : -1;
    } else lt = this.levelOf(tx, tz, ty);
    const gridOf = (i: number) => (i < 0 ? this.ground : this.levels[i].grid);
    if (ls === lt) return gridOf(ls).findPath(sx, sz, tx, tz);
    // Dua kawasan yang bersebelahan langsung: lewat pintunya sendiri, jangan memutar lewat jalan masuk yang lain.
    for (const [one, two] of [[ls, lt], [lt, ls]]) {
      const L = this.levels[one];
      for (const d of L ? [...(L.doors ?? []), L.link] : []) {
        if (d.y === undefined || this.levelOf(d.x, d.z, d.y) !== two) continue;
        const a = gridOf(ls).findPath(sx, sz, d.x, d.z), b = a && gridOf(lt).findPath(d.x, d.z, tx, tz);
        if (a && b) return [...a, ...b];
      }
    }
    // Pintu kawasan bertingkat dapat bermuara di kawasan lain (gua → lembah).
    // Titik di sisi luar memakai tinggi lantai induk, bukan lantai kota.
    const from = this.levels[ls]?.link, to = this.levels[lt]?.link;
    if (from?.y !== undefined && this.levelOf(from.x, from.z, from.y) !== ls) {
      const a = gridOf(ls).findPath(sx, sz, from.x, from.z);
      const b = a && this.findPath(from.x, from.z, from.y, tx, tz, ty);
      return a && b ? [...a, ...b] : null;
    }
    if (to?.y !== undefined && this.levelOf(to.x, to.z, to.y) !== lt) {
      const a = this.findPath(sx, sz, sy, to.x, to.z, to.y);
      const b = a && gridOf(lt).findPath(to.x, to.z, tx, tz);
      return a && b ? [...a, ...b] : null;
    }
    const out: Array<{ x: number; z: number }> = [];
    let cx = sx;
    let cz = sz;
    // turun dari lantai atas asal ke anak tangga pertamanya
    if (ls >= 0) {
      const L = this.levels[ls];
      const p = L.grid.findPath(cx, cz, L.link.x, L.link.z);
      if (!p) return null;
      out.push(...p);
      cx = L.link.x;
      cz = L.link.z;
    }
    if (lt < 0) {
      const p = this.ground.findPath(cx, cz, tx, tz);
      if (!p) return null;
      out.push(...p);
      return out;
    }
    // naik: tanah → anak tangga pertama lantai tujuan → tujuan di lantai atas
    const L = this.levels[lt];
    const p1 = this.ground.findPath(cx, cz, L.link.x, L.link.z);
    if (!p1) return null;
    out.push(...p1);
    const p2 = L.grid.findPath(L.link.x, L.link.z, tx, tz);
    if (!p2) return null;
    out.push(...p2);
    return out;
  }
}
