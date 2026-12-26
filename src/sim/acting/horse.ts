/**
 * Kuda yang berdiri di set dan ikut berakting: mengunyah, menggerakkan kuping, mengibas ekor, kaget, dan menoleh. Geraknya
 * ditambahkan di atas pose mesin kuda. Tulis kejadiannya lewat salurannya: `horse.look.to(t, 30, 5, 'snap')`. Derajat, frame akting.
 */
import type * as T from 'three';
import type { HorseModel } from '../horseModel';
import { Channel } from './curve';

const DEG = Math.PI / 180;

export class HorseActor {
  /** Leher naik −, kepala mengangguk +, menoleh kiri +, kepala miring kiri +, kuping ke belakang −, ekor ke samping. */
  readonly neck = new Channel(0);
  readonly nod = new Channel(0);
  readonly look = new Channel(0);
  readonly tilt = new Channel(0);
  readonly ear = new Channel(0);
  readonly tail = new Channel(0);
  /** Hanya tampil di rentang ini. Tanpa isi: selalu ada. */
  private seen: Array<[number, number]> = [];
  private memo = new WeakMap<T.Object3D, { base: number[]; put: number[] }>();
  constructor(readonly id: string) {}

  /** Kudanya baru ada dari frame `from` sampai `to`, misalnya datang bersama penunggangnya di shot tertentu. */
  only(from: number, to: number) { this.seen.push([from, to]); return this; }
  /** Mengusir lalat sepanjang film: kuping, ekor, sesekali mengangguk. */
  idle(from: number, to: number) {
    for (let t = from, i = 0; t < to; t += 46 + ((i * 29) % 37), i++) {
      this.ear.kick(t, i % 2 ? 30 : -26, 5, 5);
      this.tail.kick(t + 9, i % 2 ? 26 : -30, 1.7, 14);
      if (i % 3 === 0) this.nod.kick(t + 14, 9, 2.2, 9);
    }
    return this;
  }
  /** Kaget: kepalanya terangkat, kuping ke belakang, menoleh ke `side` derajat, lalu tenang lagi. */
  startle(t: number, side = 46) {
    this.neck.to(t, -20, 2.5, 'pop'); this.nod.to(t, 14, 2.5, 'pop'); this.ear.to(t, -24, 2, 'pop');
    this.look.to(t + 5, side, 4, 'snap'); this.look.to(t + 26, 0, 6, 'soft');
    this.neck.to(t + 24, 0, 8, 'soft'); this.nod.to(t + 24, 0, 8, 'soft'); this.ear.to(t + 24, 0, 6, 'soft');
    return this;
  }
  /** Menambah putaran di atas pose dari mesin kuda, aman dipanggil berulang pada frame yang sama. */
  private add(o: T.Object3D, x: number, y: number, z: number) {
    const r = o.rotation, now = [r.x, r.y, r.z], m = this.memo.get(o), base = m && now.every((v, i) => Math.abs(v - m.put[i]) < 1e-9) ? m.base : now;
    r.set(base[0] + x * DEG, base[1] + y * DEG, base[2] + z * DEG, r.order);
    this.memo.set(o, { base, put: [r.x, r.y, r.z] });
  }
  draw(t: number, h: HorseModel) {
    if (this.seen.length) h.group.visible = this.seen.some(([a, b]) => t >= a && t < b);
    const chew = Math.sin(t * 0.62) * (Math.sin(t * 0.043) > -0.35 ? 1 : 0), look = this.look.at(t), ear = this.ear.at(t);
    this.add(h.neckGroup, this.neck.at(t) + 2.2 * Math.sin(t * 0.09), look * 0.35, 0);
    this.add(h.headGroup, this.nod.at(t) + 1.6 * chew, look * 0.65, this.tilt.at(t) + 1.4 * Math.sin(t * 0.31) * Math.abs(chew));
    this.add(h.earLeftGroup, ear, 0, 0);
    this.add(h.earRightGroup, ear * 0.6 + 4 * Math.sin(t * 0.2), 0, 0);
    this.add(h.tailGroup, 0, this.tail.at(t) + 7 * Math.sin(t * 0.13), 0);
  }
}
