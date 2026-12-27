/**
 * Auto doing: sebutkan urutan kerjanya, waktunya menyusul sendiri. Tiap gerakan mulai begitu yang sebelumnya selesai, dari tempat dan
 * sikap ia berada saat itu, jadi tidak ada orang yang pindah tempat di antara dua gambar. Matanya berangkat lebih dulu dari badannya,
 * langkahnya berbunyi sendiri, dan semuanya tercatat di list gerakan.
 *
 *   const j = doing(stage, jack, f(0), { steps: 'langkah kayu' });
 *   j.go([[3.4, 1.5]]).knock(pintu.knuckles()).mark('ketuk').wait(80).pull(pintu, { to: [[1.2, 0.9], [0.1, 0.25]] }).say('j_botol');
 *   j.when.ketuk;        // frame sesudah ketukannya
 */
import * as T from 'three';
import { bootsDown, getUp, hopDown, kneelDown, knock, pickUp, shove, sitDown, standUp, stepAside, stepOver, stumble, teeter, throwFar, type KneelOpts } from './actions';
import { standing } from './bodily';
import type { Door } from './doors';
import type { Human, V3 } from './human';
import { travel, type Travel, type TravelOpts } from './travel';

/** Yang dibutuhkan dari panggungnya: bunyi langkah dan ucapan. */
interface Place<Id extends string> {
  footsteps(h: Human, name: string, from: number, to: number, gain?: number | ((t: number) => number)): void;
  dialog: { say(t: number, id: Id, o?: { nod?: number; gain?: number; by?: Human }): unknown; secs(id: Id): number };
}
export interface DoingOpts { /** bunyi langkahnya */ steps?: string; /** kerasnya, 0..1 */ loud?: number }
export interface GoOpts extends TravelOpts { /** Ke mana matanya selagi berjalan. `null` = lurus ke depan. */ eyes?: ((t: number) => T.Vector3) | null; steps?: string; loud?: number }

export class Doing<Id extends string> {
  /** Frame-frame yang dinamai dengan `mark`. */
  readonly when: Record<string, number> = {};
  /** Perjalanannya yang terakhir. */
  way: Travel | null = null;
  constructor(private stage: Place<Id>, readonly h: Human, public t: number, private o: DoingOpts = {}) {}
  /** Catat frame ini dengan nama, digeser `by` frame. */
  mark(name: string, by = 0) { this.when[name] = this.t + by; return this; }
  /** Diam di tempat `n` frame, atau sampai frame tertentu. */
  wait(n: number) { this.t += n; return this; }
  until(t: number) { this.t = Math.max(this.t, t); return this; }
  /** Apa saja yang tidak ada namanya: `fn` mendapat frame sekarang. Kembaliannya frame selesai, atau tidak ada kalau tidak memakan waktu. */
  do(fn: (t: number, h: Human) => number | void) { const to = fn(this.t, this.h); if (typeof to === 'number') this.t = to; return this; }

  /** Berjalan, berlari, atau mengendap lewat titik-titik ini. Matanya ke arah jalannya dulu, baru badannya. */
  go(way: Array<[number, number]>, o: GoOpts = {}) {
    const { eyes, steps, loud, ...rest } = o, now = standing(this.h, this.t), first = way[0], r = travel(this.h, this.t, way, rest);
    if (eyes) this.h.gaze(this.t - 3, eyes, 0.75, 9);
    else if (eyes === undefined && first) {
      const a = (Math.atan2(first[0] - now.x, first[1] - now.z) * 180) / Math.PI, off = Math.abs(((a - now.yaw + 540) % 360) - 180), far = way[way.length - 1], aim = off > 25 ? first : far, high = now.y + 1.25;
      this.h.gaze(this.t - 4, () => new T.Vector3(now.x + (aim[0] - now.x) * 2.5, high, now.z + (aim[1] - now.z) * 2.5), 0.6, 8).gaze(this.t + 12, null, 0, 12);
    }
    const name = steps ?? this.o.steps;
    if (name) this.stage.footsteps(this.h, name, r.from, r.to, loud ?? this.o.loud ?? 0.6);
    this.way = r; this.t = o.until === undefined ? r.arrive + 2 : r.to;
    return this;
  }
  /** Berputar di tempat ke hadap ini, derajat. */
  face(yaw: number, o: TravelOpts = {}) { const r = travel(this.h, this.t, [], { turn: yaw, ...o }); this.way = r; this.t = r.arrive + 2; return this; }
  kneel(o?: KneelOpts) { this.t = kneelDown(this.h, this.t, o).to; return this; }
  rise(o?: Parameters<typeof standUp>[2]) { this.t = standUp(this.h, this.t, o).to; return this; }
  pick(at: V3 | T.Vector3, o?: Parameters<typeof pickUp>[3]) { const r = pickUp(this.h, this.t, at, o); this.when.grab = r.grab; this.t = r.to; return this; }
  toss(to: V3 | T.Vector3, o?: Parameters<typeof throwFar>[3]) { const r = throwFar(this.h, this.t, to, o); this.when.release = r.release; this.t = r.to; return this; }
  /** Mengetuk. Frame tiap ketukannya dikirim ke `heard`. */
  knock(at: V3 | T.Vector3, o: Parameters<typeof knock>[3] & { heard?: (t: number) => void } = {}) { const r = knock(this.h, this.t, at, o); r.hits.forEach((t) => o.heard?.(t)); this.t = r.to; return this; }
  shove(who: Human, o?: Parameters<typeof shove>[3]) { const r = shove(this.h, who, this.t, o); this.when.hit = r.hit; this.t = r.to; return this; }
  stumble(o?: Parameters<typeof stumble>[2]) { this.t = stumble(this.h, this.t, o).to; return this; }
  /** Selangkah ke mana pun tanpa berputar. */
  step(o?: Parameters<typeof stepAside>[2]) { const r = stepAside(this.h, this.t, o); if (this.o.steps) this.stage.footsteps(this.h, this.o.steps, r.from, r.to, this.o.loud ?? 0.6); this.t = r.to; return this; }
  teeter(o?: Parameters<typeof teeter>[2]) { const r = teeter(this.h, this.t, o); this.when.peak = r.peak; this.t = r.to; return this; }
  stepOver(o: Parameters<typeof stepOver>[2]) { this.t = stepOver(this.h, this.t, o).to; return this; }
  hopDown(o: Parameters<typeof hopDown>[2]) { const r = hopDown(this.h, this.t, o); this.when.land = r.land; this.t = r.to; return this; }
  bootsDown(o?: Parameters<typeof bootsDown>[2]) { const r = bootsDown(this.h, this.t, o); [this.when.heel1, this.when.heel2] = r.heels; this.t = r.to; return this; }
  /** Duduk di bangku di belakangnya. `when.down` = beratnya sampai di dudukannya. */
  sit(o: Parameters<typeof sitDown>[2]) { const r = sitDown(this.h, this.t, o); this.when.down = r.down; this.t = r.to; return this; }
  getUp(o?: Parameters<typeof getUp>[2]) { this.t = getUp(this.h, this.t, o).to; return this; }
  /** Mendorong pintu dan masuk. `when.open` = daunnya mulai bergerak, `when.through` = badannya sudah lewat. */
  push(door: Door, o: Parameters<Door['push']>[2] = {}) { const r = door.push(this.h, this.t, o); this.pass(r.way, r.start, r.through); return this; }
  /** Menarik pintu dan lewat. Tanpa `drawn: false` ia menariknya tertutup di belakangnya sambil jalan. `when.shut` = daunnya rapat. */
  pull(door: Door, o: Parameters<Door['pull']>[2]) { const r = door.pull(this.h, this.t, o); this.pass(r.way, r.turn, r.shut); this.when.shut = r.shut; return this; }
  shut(door: Door, how: 'behind' | 'facing' = 'behind', o: Parameters<Door['shut']>[3] = {}) { const r = door.shut(this.h, this.t, how, o); this.when.shut = r.shut; this.t = r.to; return this; }
  private pass(way: Travel, open: number, through: number) {
    if (this.o.steps) this.stage.footsteps(this.h, this.o.steps, way.from, way.to, this.o.loud ?? 0.6);
    this.when.open = open; this.when.through = through; this.way = way; this.t = way.arrive + 2;
  }
  /** Mengucapkan sesuatu. `wait: false` = sambil mengerjakan yang berikutnya. */
  say(id: Id, o: { nod?: number; /** kerasnya, misalnya dari jauh */ gain?: number; wait?: boolean } = {}) { this.when[id] = this.t; this.stage.dialog.say(this.t, id, { nod: o.nod ?? 0.3, gain: o.gain }); if (o.wait !== false) this.t += this.stage.dialog.secs(id) * 24; return this; }
  look(...a: [face: Parameters<Human['look']>[1], frames?: number, over?: Parameters<Human['look']>[3]]) { this.h.look(this.t, a[0], a[1] ?? 9, a[2]); return this; }
  eyes(at: ((t: number) => T.Vector3) | null, much = 0.8, frames = 9) { this.h.gaze(this.t, at, at ? much : 0, frames); return this; }
}
export const doing = <Id extends string>(stage: Place<Id>, h: Human, t0: number, o?: DoingOpts) => new Doing<Id>(stage, h, t0, o);
