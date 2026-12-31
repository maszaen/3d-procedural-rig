/**
 * Rumah petani satu kamar sebagai tempat bermain: pintunya bisa didorong dan ditarik, selimutnya terangkat oleh dada orang di bawahnya,
 * lampu minyak dan tungkunya menyala, tirainya bergerak, dan bunga di meja lampunya bisa layu dan gugur satu kelopak.
 *
 *   export const home = new HomeSet(stage, { at: [151.1, 0.6, 1039.5], sleeper: bunga });
 *   j.push(home.door, { to: … });                       // membuka pintu
 *   bunga.pin('L', …, home.onQuilt(0.17, -0.12), …);    // tangan di atas selimut
 */
import * as T from 'three';
import { farmhouseRoom, ROOM, ROOM_SOLIDS } from '../../assets/farmhouse';
import { medicineBottle } from '../../assets/fieldProps';
import { BED } from '../../assets/homeProps';
import { solidBox } from '../../sim/acting/anatomy';
import { SWELL } from '../../sim/acting/chest';
import { Channel } from '../../sim/acting/curve';
import { Door } from '../../sim/acting/doors';
import type { Human, V3 } from '../../sim/acting/human';
import type { AnyStage } from './stage';

export interface HomeSetOpts {
  /** Titik nol kamarnya di ruang set: di lantai, di tengah kamar. */
  at: V3;
  /** Yang berbaring di tempat tidur. Selimutnya ikut napasnya. */
  sleeper?: Human;
  /** Botol obat kosong di meja lampu: [x, z, putaran] dari tengah mejanya. */
  empties?: ReadonlyArray<readonly [number, number, number]>;
  /** Kelopak mana yang gugur. */
  petal?: number;
}
export const MATTRESS = BED.h - 0.015;

export class HomeSet {
  /** Bentuk selimutnya: terangkat, lutut di bawahnya, dan tersibak ke samping. */
  readonly cover = { up: new Channel(0), knee: new Channel(0), side: new Channel(0) };
  /** Layunya bunga, angin di tirai, dan angin yang menggoyang apinya. */
  readonly wilt = new Channel(0.55); readonly draught = new Channel(0.12); readonly gust = new Channel(0);
  /** Kapan satu kelopak gugur, dan berapa lama melayangnya. */
  readonly fall = { at: 1e9, petal: 3, long: 34 };
  /** Pintu rumahnya membuka ke dalam: dari teras didorong, dari kamar ditarik. */
  readonly door: Door;
  /** Tempat kelopak itu rebah, letak bunganya, dan letak botol kosongnya, ruang set. */
  readonly land: V3; readonly flower: V3; readonly empty: V3;
  private cloth: ReturnType<typeof farmhouseRoom>['quilt'] | null = null;

  constructor(private stage: AnyStage, private o: HomeSetOpts) {
    const hinge = this.point(ROOM.door.x0 + 0.015, 0, ROOM.z0 - 0.02), { stand } = ROOM;
    this.fall.petal = o.petal ?? 3;
    this.door = new Door({ hinge: [hinge[0], hinge[2]], along: 90, into: 0, width: ROOM.door.x1 - ROOM.door.x0 - 0.03, handle: { r: 0.83, y: 1.02 }, y: o.at[1] });
    this.land = this.point(stand.x + 0.192, stand.h + 0.006, stand.z + 0.045); this.flower = this.point(stand.x + 0.12, stand.h + 0.27, stand.z - 0.02); this.empty = this.point(stand.x + 0.17, stand.h + 0.1, stand.z + 0.13);
    stage.add((set) => this.build(set));
  }
  /** Titik di kamar itu, ruang set. */
  point = (x: number, y: number, z: number): V3 => [this.o.at[0] + x, this.o.at[1] + y, this.o.at[2] + z];
  /** Titik di tempat tidur, dari tengah kasurnya. */
  bed = (x: number, y: number, z: number) => new T.Vector3(...this.point(ROOM.bed.x + x, y, ROOM.bed.z + z));
  /** Titik di atas selimut. Dipakai tangan yang diletakkan di situ. */
  onQuilt = (x: number, z: number, lift = 0.012) => () => this.bed(x, (this.cloth?.top(x, z) ?? BED.h + 0.16) + lift, z);
  /** Daftarkan dinding dan perabotnya sebagai benda padat. */
  solid() { for (const [name, [x, y, z], size] of ROOM_SOLIDS) this.stage.solids.push({ ...solidBox(name, this.point(x, y, z), size), drawn: true, ...(name === 'kasur' && { soft: 0.12 }) }); return this; }

  private build(set: T.Group) {
    const { stage, o, cover, wilt, draught, gust, fall, land: rest } = this, zero = stage.origin, r = farmhouseRoom({ sleeper: 0.95 }), g = new T.Group(), who = o.sleeper;
    this.cloth = r.quilt; g.position.set(zero[0] + o.at[0], zero[1] + o.at[1], zero[2] + o.at[2]); g.add(r.group);
    for (const [x, z, turn] of o.empties ?? [[0.17, 0.12, 0.3], [0.085, 0.145, -0.5]]) { const b = medicineBottle({ left: 0 }); b.position.set(ROOM.stand.x + x, ROOM.stand.h + 0.098, ROOM.stand.z + z); b.rotation.y = turn; r.group.add(b); }
    set.add(g);
    // Selimutnya terangkat persis sebanyak dada di bawahnya.
    const rise = (t: number) => (!who || stage.parked(who, t) ? 0 : 1.15 * SWELL * who.home.scale * who.breath(t));
    const petal = r.flower.petals[fall.petal], home = { p: petal.position.clone(), q: petal.quaternion.clone(), up: petal.parent! }, a = new T.Vector3(), q = new T.Quaternion(), land = new T.Vector3(), start = { p: new T.Vector3(), q: new T.Quaternion() }, flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0.8));
    return (t: number) => {
      r.door.rotation.y = -this.door.open.at(t);
      r.lamp.burn(1 - 0.5 * gust.at(t), t * (1 + gust.at(t) * 0.02)); r.stove.burn(1, t);
      r.quilt.shape(rise(t), cover.up.at(t), cover.knee.at(t), cover.side.at(t));
      r.flower.droop(wilt.at(t));
      r.curtains.forEach((c, i) => c.shape(draught.at(t) * (0.8 + 0.2 * Math.sin(t * 0.09 + i)), t + i * 20));
      // Kelopaknya lepas, melayang bergoyang seperti daun, rebah di meja di antara botol kosong.
      const d = t - fall.at;
      if (d < 0) { if (petal.parent !== home.up) home.up.add(petal); petal.position.copy(home.p); petal.quaternion.copy(home.q); return; }
      if (petal.parent !== r.group) { petal.getWorldPosition(a); petal.getWorldQuaternion(q); r.group.worldToLocal(a); start.p.copy(a); start.q.copy(q); r.group.add(petal); }
      const u = Math.min(1, d / fall.long), end = land.set(rest[0] - o.at[0], rest[1] - o.at[1], rest[2] - o.at[2]), sway = Math.sin(u * 7.5) * 0.034 * (1 - u ** 4), e = u * u * (3 - 2 * u);
      petal.position.set(start.p.x + (end.x - start.p.x) * e + sway, start.p.y + (end.y - start.p.y) * u ** 1.25, start.p.z + (end.z - start.p.z) * e + sway * 0.5);
      petal.quaternion.copy(start.q).slerp(flat, Math.min(1, u * 1.3)).multiply(q.setFromAxisAngle(new T.Vector3(0, 0, 1), sway * 16));
    };
  }
}
