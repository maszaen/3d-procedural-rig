/**
 * Pasar dan pesta jalanan di sekitar panggung: lapak, bendera, jemuran, tiang, labu, dan burung yang berputar. Yang tertiup
 * angin digerakkan `update`. Letak dalam ruang set, `origin` = titik nolnya di dunia.
 */
import * as T from 'three';
import { bird, bunting, laundry, marketStall, type Fruit } from './fair';
import { Toy, toon, type P3 } from './toy';

export class Fairground {
  private moving: Array<(t: number) => void> = [];
  constructor(readonly set: T.Group, readonly origin: P3 = [0, 0, 0]) {}

  /** Taruh benda di (x, z), diputar `yaw` derajat. */
  put(o: T.Object3D, x: number, z: number, yaw = 0, y = 0, size = 1) {
    o.position.set(x + this.origin[0], y, z + this.origin[2]);
    o.rotation.y = (yaw * Math.PI) / 180;
    o.scale.setScalar(size);
    this.set.add(o);
    return o;
  }
  /** Lapak bertenda. Tepi tendanya berkibar. */
  stall(x: number, z: number, yaw: number, o: { a?: number; b?: number; goods?: Fruit[]; seed?: number; w?: number } = {}) {
    const s = marketStall(o), n = this.moving.length;
    this.put(s.group, x, z, yaw);
    s.flaps.forEach((f, i) => this.moving.push((t) => { f.rotation.x = 0.16 * Math.sin(t * 0.2 + (n + i) * 0.8) + 0.07 * Math.sin(t * 0.49 + (n + i) * 1.7); }));
  }
  /** Labu di tanah: [x, y, z, jari-jari]. */
  pumpkins(list: Array<readonly [number, number, number, number]>) {
    const t = new Toy(0.006), skin = toon(0xea7a24), stem = toon(0x5c7a34);
    for (const [x, y, z, r] of list) t.ball(skin, [x, y, z], [r * 1.12, r * 0.86, r * 1.12], undefined, 18).rod(stem, [x, y + r * 0.8, z], [x + 0.02, y + r * 1.2, z], 0.018, 0.013, 7);
    this.put(t.done(true, true), 0, 0);
  }
  /** Tiang kayu berkepala emas setinggi 4,8 m. */
  poles(list: Array<readonly [number, number]>) {
    const t = new Toy(0.006), wood = toon(0x9a6a3c);
    for (const [x, z] of list) t.rod(wood, [x, 0, z], [x, 4.75, z], 0.06, 0.045, 12).ball(toon(0xf5b83d), [x, 4.8, z], 0.085, undefined, 14).add(wood, new T.CylinderGeometry(0.16, 0.2, 0.16, 14), [x, 0.08, z]);
    this.put(t.done(true, true), 0, 0);
  }
  /** Bendera segitiga dari `a` ke `b`, melendut `sag` meter. */
  bunting(a: P3, b: P3, sag: number, seed = 0) {
    const l = bunting(a, b, { sag, seed });
    this.put(l.group, 0, 0);
    this.moving.push(l.wave);
  }
  /** Jemuran sepanjang `length` meter. */
  laundry(length: number, x: number, z: number, yaw = 0) {
    const l = laundry(length);
    this.put(l.group, x, z, yaw);
    this.moving.push(l.wave);
  }
  /** Kawanan burung yang berputar di atas (x, z). */
  flock(n: number, x: number, z: number, high = 11, radius = 13) {
    for (let i = 0; i < n; i++) {
      const b = bird([0x4a4f5c, 0xf4efe2, 0x5b6f8c][i % 3]);
      b.group.scale.setScalar(1.15);
      this.set.add(b.group);
      this.moving.push((t) => {
        const a = t * 0.012 + i * 0.16, r = radius + 1.6 * Math.sin(i * 2.1);
        b.group.position.set(x + Math.cos(a) * r + this.origin[0], high + 0.8 * Math.sin(i * 1.7) + 0.4 * Math.sin(t * 0.05 + i), Math.sin(a) * r * 0.7 + z + this.origin[2]);
        b.group.rotation.set(0, Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.7), 0.25);
        b.flap(0.2 + 0.75 * Math.sin(t * 0.9 + i * 1.3));
      });
    }
  }
  update(t: number) { for (const f of this.moving) f(t); }
}
