/**
 * Pintu berengsel dan semua cara orang memakainya. Patokannya gagang pintu: dari letaknya dihitung tempat berdirinya, tangan mana yang
 * dipakai, dan jalannya, supaya daunnya tidak pernah menyapu badannya dan tangannya selalu tepat di gagangnya.
 *
 *   const pintu = new Door({ hinge: [2.3, 0.55], along: 0, into: 90, width: 0.9 });
 *   const masuk = pintu.push(jack, f(10), { to: [1.2, 1.0] });   // memutar gagang, mendorong, melangkah masuk
 *   pintu.shut(jack, masuk.through, 'behind');                   // menutup tanpa menoleh: tangannya mendorong daun ke belakang badannya
 */
import * as T from 'three';
import { clamp, smoothstep } from '../mathx';
import { Channel } from './curve';
import type { Human } from './human';
import { note, touchAt } from './moveList';
import { travel, type Travel, type TravelOpts } from './travel';

export interface DoorOpts {
  /** Engselnya, [x, z] ruang set. */
  hinge: [number, number];
  /** Arah dari engsel ke gagang saat tertutup, derajat (0 = +z, 90 = +x). */
  along: number;
  /** Ke arah mana daunnya membuka, derajat: tegak lurus `along`. */
  into: number;
  width: number;
  /** Gagangnya: sejauh ini dari engsel (bawaan 0,1 m dari tepi daun) dan setinggi ini dari `y`. */
  handle?: { r?: number; y?: number };
  /** Setengah tebal daun ditambah menonjolnya gagang. */
  thick?: number;
  y?: number;
  /** Kanal yang sudah menggerakkan daunnya di set: radian terbuka. */
  angle?: Channel;
}
type P2 = [number, number];
/** Sejauh ini telapak sampai dari bahunya tanpa menarik badannya, meter. */
const REACH = 0.605;
const DEG = Math.PI / 180, dirOf = (d: number): P2 => [Math.sin(d * DEG), Math.cos(d * DEG)];

export class Door {
  /** Seberapa terbuka daunnya, radian. */
  readonly open: Channel;
  readonly u: P2; readonly n: P2;
  readonly r: number; readonly high: number;
  constructor(readonly o: DoorOpts) {
    this.open = o.angle ?? new Channel(0); this.u = dirOf(o.along); this.n = dirOf(o.into);
    this.r = o.handle?.r ?? o.width - 0.1; this.high = (o.y ?? 0) + (o.handle?.y ?? 1.0);
  }
  /** Titik di ruang pintunya → ruang set: `a` meter dari engsel sepanjang kusen, `b` meter ke arah bukaannya. */
  spot(a: number, b: number): P2 { const [hx, hz] = this.o.hinge; return [hx + this.u[0] * a + this.n[0] * b, hz + this.u[1] * a + this.n[1] * b]; }
  /** Gagangnya di frame `t`. `face` 1 = sisi ruangan yang dituju bukaannya, −1 = sisi seberangnya. */
  handle(t: number, face: 1 | -1, r = this.r, out = this.o.thick ?? 0.055): T.Vector3 {
    const a = this.open.at(t), c = Math.cos(a), s = Math.sin(a), [x, z] = this.spot(r * c - face * out * s, r * s + face * out * c);
    return new T.Vector3(x, this.high, z);
  }
  /** Titik untuk mengetuk: setinggi dada, di sisi orang yang akan menariknya (1) atau mendorongnya (−1). */
  knuckles(face: 1 | -1 = 1, y = 1.34): T.Vector3 { const [x, z] = this.spot(this.r - 0.2, 0.03 * face); return new T.Vector3(x, (this.o.y ?? 0) + y, z); }
  /** Sebutkan sudutnya sendiri (angin, terbuka sejak awal). */
  to(t: number, open: number, frames: number, kind: 'soft' | 'line' | 'cut' | 'slam' = 'soft') { this.open.to(t, open, frames, kind); return this; }
  /** Hadap orang yang menatap ke arah ini, derajat. */
  private yaw(v: P2) { return Math.atan2(v[0], v[1]) / DEG; }
  /** Tangan di sisi mana gagangnya berada bagi orang yang menghadap `f`. */
  private latchHand(f: P2): 'L' | 'R' { return this.u[0] * f[1] - this.u[1] * f[0] > 0 ? 'L' : 'R'; }
  /** Tempat berdiri untuk mendorongnya (daunnya menjauh) atau menariknya (daunnya mendekat, ia berdiri di luar sapuannya). */
  stand(way: 'push' | 'pull'): { at: P2; yaw: number } {
    return way === 'push' ? { at: this.spot(this.r - 0.13, -0.47), yaw: this.yaw(this.n) } : { at: this.spot(this.r + 0.15, 0.58), yaw: this.yaw([-this.n[0], -this.n[1]]) };
  }

  /** Sudut terjauh ke arah `to` yang gagangnya masih terjangkau tangan dari bahu ini. */
  private held(shoulder: T.Vector3, face: 1 | -1, from: number, to: number, r = this.r) {
    let best = from;
    for (let i = 1; i <= 40; i++) {
      const a = from + ((to - from) * i) / 40, c = Math.cos(a), s = Math.sin(a), out = this.o.thick ?? 0.055, [x, z] = this.spot(r * c - face * out * s, r * s + face * out * c);
      if (Math.hypot(x - shoulder.x, this.high - shoulder.y, z - shoulder.z) > REACH) break;
      best = a;
    }
    return best;
  }
  /** Daunnya mengikuti tangan: `goal` = sudut yang diinginkan di frame itu, `limit` = yang terjangkau. Kembaliannya frame saat tangannya harus melepas. */
  private led(t0: number, t1: number, goal: (t: number) => number, limit: (t: number, from: number, to: number) => number) {
    let a = this.open.at(t0), free = t1;
    for (let t = Math.ceil(t0); t < t1; t++) {
      const want = goal(t + 1), can = limit(t + 1, a, want);
      if (Math.abs(want - can) > 0.12) { free = t; break; }
      this.open.to(t, can, 1, 'line'); a = can;
    }
    return { free, at: a };
  }

  /**
   * Mendorong pintu dan masuk. Ia sudah berdiri di `stand('push')`. Tangan memutar gagang, badannya mulai maju, dan daunnya membuka
   * sejauh lengannya mendorong. `to` = jalannya sesudah di dalam.
   */
  push(h: Human, t0: number, o: { to?: P2[]; wide?: number; slow?: number; /** mengintip dulu lewat celahnya, frame */ peek?: number; /** berhenti di ambangnya, sejauh ini melewati kusennya, meter */ sill?: number; walk?: TravelOpts } = {}) {
    const k = o.slow ?? 1, side = this.latchHand(this.n), wide = (o.wide ?? 86) * DEG, touch = t0 + 9 * k, turn = touch + 4 * k, start = turn + (o.peek ?? 0);
    const in1 = this.spot(this.o.width * 0.575, 0.15), in2 = this.spot(this.o.width * 0.6, this.o.width + 0.14), way = travel(h, start - 5, o.sill === undefined ? [in1, in2, ...(o.to ?? [])] : [this.spot(this.o.width * 0.6, o.sill)], { speed: 0.95 / k, swing: side === 'L' ? [0.1, 0.6] : [0.6, 0.1], in: 9, ...o.walk });
    const crack = o.peek ? 0.24 : 0;
    if (o.peek) this.open.to(turn, crack, 10 * k, 'soft');
    const span = 24 * k, run = this.led(start, start + span + 8, (t) => crack + (wide - crack) * smoothstep(0, span, t - start), (t, a, b) => this.held(way.shoulder(t, side), -1, a, b)), free = Math.min(run.free, start + span);
    this.open.to(free, wide, 12 * k, 'soft');
    touchAt(h, side, t0, touch, free, (t) => this.handle(Math.min(t, free), -1).add(new T.Vector3(0, 0.012, 0))).hand(t0 + 1, side, 'genggam', 8 * k, { roll: 62, flex: 6 }).wrist(touch, side, { roll: 90 }, 4 * k).hand(free, side, 'santai', 10);
    h.gaze(t0 - 4, () => this.handle(t0, -1), 0.8, 6).gaze(turn + 3, null, 0, 10);
    let through = way.from;
    for (let t = way.from; t < way.to; t += 0.5) { const p = way.at(t), b = (p.x - this.o.hinge[0]) * this.n[0] + (p.z - this.o.hinge[1]) * this.n[1]; if (b > this.o.width + 0.04) { through = t; break; } }
    note(h, t0, 'membuka pintu', `mendorong gagangnya, tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
    return { from: t0, touch, turn, start, /** Tangannya melepas gagang. */ free, /** Badannya sudah lewat sapuan daunnya: pintunya boleh ditutup. */ through, way, hand: side };
  }

  /**
   * Membukakan pintu dari dalam dan tetap berdiri di situ: gagangnya ditarik, daunnya berayun lewat di sampingnya, tangannya melepas begitu
   * lengannya habis. Ia berdiri di `stand('pull')`, di luar sapuan daunnya.
   */
  draw(h: Human, t0: number, o: { wide?: number; slow?: number } = {}) {
    const k = o.slow ?? 1, face: P2 = [-this.n[0], -this.n[1]], side = this.latchHand(face), touch = t0 + 9 * k, turn = touch + 4 * k, wide = (o.wide ?? 88) * DEG, full = turn + 22 * k, s = h.home.scale, a0 = h.get('yaw', t0) * DEG, sd = side === 'L' ? 1 : -1;
    const still = new T.Vector3(h.get('x', t0) + Math.cos(a0) * sd * 0.151 * s, h.get('y', t0) + 1.28 * s, h.get('z', t0) - Math.sin(a0) * sd * 0.151 * s);
    this.open.to(turn, wide, 22 * k, 'soft');
    let away = turn; while (away < full && this.handle(away, 1).distanceTo(still) < REACH) away += 0.5;
    touchAt(h, side, t0, touch, away, (t) => this.handle(Math.min(t, away), 1)).hand(t0 + 1, side, 'genggam', 8 * k, { roll: 62, flex: 6 }).wrist(touch, side, { roll: 90 }, 4 * k).hand(away, side, 'santai', 10);
    h.gaze(t0 - 4, () => this.handle(t0, 1), 0.8, 6).pose(t0 + 1, { bend: 9, twist: 12 * -sd }, 8 * k, 'soft').pose(turn, { bend: -3, twist: 0 }, 8 * k, 'soft').pose(turn + 10 * k, { bend: 0 }, 10, 'soft');
    note(h, t0, 'membuka pintu', `membukakan dari dalam, tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
    return { from: t0, turn, /** Tangannya melepas gagang. */ free: away, /** Daunnya terbuka penuh. */ to: full, hand: side };
  }

  /**
   * Menarik pintu ke arahnya dan keluar. Ia berdiri di `stand('pull')`, di luar sapuan daunnya, jadi tidak perlu mundur. `drawn` = menariknya
   * tertutup dari luar sambil terus berjalan, lengannya tertinggal di belakang badannya: cara orang menutup pintu tanpa menoleh.
   */
  pull(h: Human, t0: number, o: { to: P2[]; slow?: number; drawn?: boolean; walk?: TravelOpts }) {
    const k = o.slow ?? 1, face: P2 = [-this.n[0], -this.n[1]], side = this.latchHand(face), near = side === 'L' ? 'R' : 'L', touch = t0 + 9 * k, turn = touch + 4 * k, drawn = o.drawn ?? true, wide = (drawn ? 66 : 84) * DEG, full = turn + 20 * k;
    this.open.to(turn, wide, 20 * k, 'soft');
    let let_ = turn;
    const s = h.home.scale, a0 = h.get('yaw', t0) * DEG, sd = side === 'L' ? 1 : -1, still = new T.Vector3(h.get('x', t0) + Math.cos(a0) * sd * 0.151 * s, h.get('y', t0) + 1.28 * s, h.get('z', t0) - Math.sin(a0) * sd * 0.151 * s);
    // Sesudah tarikan pertamanya daunnya sudah berayun sendiri, dan ia mulai melangkah.
    while (let_ < turn + 6 * k && this.handle(let_, 1).distanceTo(still) < REACH) let_ += 0.5;
    touchAt(h, side, t0, touch, let_, (t) => this.handle(Math.min(t, let_), 1)).hand(t0 + 1, side, 'genggam', 8 * k, { roll: 62, flex: 6 }).wrist(touch, side, { roll: 90 }, 4 * k).hand(let_, side, 'santai', 10);
    // Badannya condong dan bahunya maju ke gagangnya, lalu bobotnya yang menarik daunnya.
    h.gaze(t0 - 4, () => this.handle(t0, 1), 0.8, 6).gaze(turn + 4, null, 0, 10).pose(t0 + 1, { bend: 9, twist: 14 * -sd }, 8 * k, 'soft').pose(turn, { bend: -4, twist: 0 }, 7 * k, 'soft').pose(turn + 9 * k, { bend: 0 }, 10, 'soft');
    const door1 = this.spot(this.o.width * 0.54, 0.08), door2 = this.spot(this.o.width * 0.52, -0.6), way = travel(h, turn + 7 * k, [this.spot(this.o.width * 0.6, 0.42), door1, door2, ...o.to], { speed: 1.0 / k, swing: near === 'L' ? [0.1, 0.5] : [0.5, 0.1], tight: true, ...o.walk }), depth = (t: number) => { const p = way.at(t); return (p.x - this.o.hinge[0]) * this.n[0] + (p.z - this.o.hinge[1]) * this.n[1]; };
    let shut = way.to;
    if (drawn) {
      // Tangan di sisi engsel mengambil gagang luarnya saat ia lewat, lalu daunnya ikut tertarik oleh langkahnya sendiri.
      let grab = Math.max(way.from, full - 4);
      while (grab < way.to && way.shoulder(grab, near).distanceTo(this.handle(grab, -1)) > REACH) grab += 0.5;
      grab = Math.ceil(grab);
      const grip = (a: number) => { const c = Math.cos(a), q = Math.sin(a), [x, z] = this.spot(this.r * c + 0.055 * q, this.r * q - 0.055 * c); return new T.Vector3(x, this.high, z); }, EARLY = 6;
      let a = this.open.at(grab), t = grab, away = 0, rest = 0;
      const leaf: number[] = new Array(EARLY + 1).fill(a);
      for (; t < way.to - 1 && a > 0.001; t++) {
        const p = way.shoulder(t + 1, near), m = way.at(t + 2).sub(way.at(t - 1)), q0 = grip(a).sub(p);
        // Gagangnya sudah tepat di belakang punggung: tangannya melepas, ayunan daunnya sendiri yang menutup sisanya.
        if (a < 0.96 && m.length() > 0.02 && (m.x * q0.x + m.z * q0.z) / (Math.hypot(m.x, m.z) * Math.hypot(q0.x, q0.z)) < -0.76) { away = t; rest = Math.max(5, Math.round(a * 13)); break; }
        let next = a;
        while (next > 0 && grip(next).distanceTo(p) > REACH - 0.01) next = Math.max(0, next - 0.004);
        // Sesudah ia di luar, sisanya ditarik rapat dengan sekali ayun.
        if (depth(t + 1) < -0.24) next = Math.min(next, Math.max(0, a - 0.16));
        leaf.push(next); a = next;
      }
      // Daunnya tidak tersentak: ia mulai ikut beberapa frame sebelum lengannya habis, dan lajunya naik pelan-pelan.
      let pulled = leaf.map((_, i) => { let least = leaf[i]; for (let j = 1; j <= EARLY + 4 && i + j < leaf.length; j++) least = Math.min(least, leaf[i + j] + 0.085 * j); return least; });
      for (let n = 0; n < 2; n++) pulled = pulled.map((q, i) => (i ? (pulled[i - 1] + 2 * q + (pulled[i + 1] ?? q)) / 4 : q));
      pulled.forEach((q, i) => { if (i) this.open.to(grab - EARLY + i - 1, q, 1, 'line'); });
      if (away) { this.open.to(t, 0, rest, 'line'); t += rest; }
      shut = t;
      // Tangannya langsung ke tempat gagangnya nanti, bukan membuntuti daun yang masih berayun.
      touchAt(h, near, grab - 12, grab, (away || shut + 1) - 1, (q) => this.handle(Math.max(q, grab), -1), { out: 14 }).hand(grab - 13, near, 'genggam', 11, { roll: 40, flex: -20 }).hand((away || shut) + 2, near, 'santai', 10);
      // Bahunya ikut terbuka ke belakang, jadi lengannya masih sampai tanpa ia menoleh.
      const bow = near === 'L' ? 'le' : 're';
      h.pose(grab - 12, { [bow]: 0 }, 11, 'soft').pose(grab - 6, { twist: near === 'L' ? 34 : -34, side: near === 'L' ? 3 : -3 }, 12, 'soft').pose((away || shut) - 1, { twist: 0, side: 0, [bow]: 0 }, 13, 'soft');
      note(h, grab, 'menutup pintu', `ditarik dari luar sambil berjalan, tangan ${near === 'L' ? 'kiri' : 'kanan'}`);
    }
    note(h, t0, 'membuka pintu', `menarik gagangnya, tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
    return { from: t0, touch, turn, free: let_, full, shut, way, hand: side };
  }

  /**
   * Menutup pintu sesudah masuk. `behind` (bawaan): ia tidak berbalik. Tangannya meraih daun di belakangnya dan mendorongnya, pintunya
   * menutup sendiri sisanya. `facing`: berbalik menghadap pintu dan menutupnya pelan-pelan dengan gagangnya, untuk orang yang tidak mau terdengar.
   */
  shut(h: Human, t0: number, how: 'behind' | 'facing' = 'behind', o: { slow?: number; hand?: 'L' | 'R'; /** ke mana sikunya selagi lengannya di belakang punggung, derajat */ elbow?: number; /** tidak sampai rapat: tersisa celah sekian derajat */ ajar?: number } = {}) {
    const k = o.slow ?? 1, rest = (o.ajar ?? 0) * DEG, latch = this.latchHand(this.n), side = o.hand ?? (latch === 'L' ? 'R' : 'L');
    if (how === 'facing') {
      // Dari sisi gagangnya, di luar sapuan daunnya.
      const at = this.spot(this.r + 0.16, 0.56), turnTo = this.yaw([-this.n[0], -this.n[1]]), go: Travel = travel(h, t0, [at], { speed: 0.8, turn: turnTo }), hand = latch, grab = Math.ceil(go.to - 4), far = 28 * k;
      this.open.to(grab, rest, far, 'soft');
      let meet = grab;
      while (meet < grab + far && this.handle(meet, 1).distanceTo(go.shoulder(go.to, hand)) > REACH - 0.04) meet += 0.5;
      touchAt(h, hand, meet - 10, meet, grab + far + 3, (t) => this.handle(t, 1), { out: 10 }).hand(meet - 10, hand, 'genggam', 8, { roll: 62 }).hand(grab + far + 4, hand, 'santai', 10).gaze(grab - 10, () => this.handle(grab, 1), 0.8, 8);
      note(h, t0, 'menutup pintu', `menghadap pintu, tangan ${hand === 'L' ? 'kiri' : 'kanan'}`);
      return { from: t0, to: grab + far + 12, shut: grab + far };
    }
    const grab = Math.ceil(t0 + 8 * k), a0 = this.open.at(t0), last = grab + 9 * k, sd = side === 'L' ? 1 : -1;
    // Selama tangannya mendorong, daunnya ikut tangan itu. Sesudah dilepas, ayunannya sendiri yang menutup.
    this.open.to(grab, Math.min(a0, 40 * DEG), 9 * k, 'soft');
    // Tangannya melepas begitu daunnya lebih jauh dari panjang lengannya.
    const arm = (t: number) => { const p = h.part('chest', t, [0.151 * sd, -0.02, 0]); return h.space ? p.applyMatrix4(h.space(t).clone().invert()) : p; };
    let let_ = last;
    for (let t = grab + 2; t < last; t += 0.5) if (arm(t).distanceTo(this.handle(t, 1, this.r - 0.02, 0.05)) > REACH - 0.055) { let_ = t; break; }
    const shut = let_ + 9 * k;
    this.open.to(let_ - 0.4, rest, 9 * k, 'line');
    touchAt(h, side, t0, grab, let_ - 3, (t) => this.handle(Math.min(t, let_ - 3), 1, this.r - 0.02, 0.05)).hand(t0, side, 'buka', 8, { roll: 20, flex: -34 }).hand(let_, side, 'santai', 10);
    // Bahunya ikut ke belakang sedikit, mukanya tetap ke depan.
    const bow = side === 'L' ? 'le' : 're';
    h.pose(t0 + 1, { twist: side === 'L' ? 26 : -26, side: side === 'L' ? 3 : -3, [bow]: o.elbow ?? -20 }, 9 * k, 'soft').pose(let_ - 1, { twist: 0, side: 0, [bow]: 0 }, 12, 'soft');
    note(h, t0, 'menutup pintu', `membelakangi pintu, tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
    return { from: t0, to: shut + 2, shut };
  }
  /** Jarak badannya dari sapuan daunnya, meter: dipakai pemeriksa. Kurang dari 0 = tersapu. */
  clear(p: T.Vector3, t: number) {
    const dx = p.x - this.o.hinge[0], dz = p.z - this.o.hinge[1], a = dx * this.u[0] + dz * this.u[1], b = dx * this.n[0] + dz * this.n[1], w = this.open.at(t), along = clamp(a * Math.cos(w) + b * Math.sin(w), 0, this.o.width), qx = along * Math.cos(w), qz = along * Math.sin(w);
    return Math.hypot(a - qx, b - qz) - 0.17;
  }
}
