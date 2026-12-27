/** Semalam · kamar Bunga: pintu, selimut yang bernapas, lampu, tungku, dan bunga terakhir yang kelopaknya gugur satu. */
import * as T from 'three';
import { farmhouseRoom, ROOM } from 'rigmo/assets/farmhouse';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { BED } from 'rigmo/assets/homeProps';
import { SWELL } from 'rigmo/sim/acting/chest';
import { Channel } from 'rigmo/sim/acting/curve';
import { Door } from 'rigmo/sim/acting/doors';
import { bunga, kamar, ORIGIN, ROOM_AT, stage, v } from './panggung';

export const cover = { up: new Channel(0), knee: new Channel(0), side: new Channel(0) }, wilt = new Channel(0.55), draught = new Channel(0.12), gust = new Channel(0);
/** Pintu rumah membuka ke dalam: dari teras didorong, dari kamar ditarik. */
const hinge = kamar(ROOM.door.x0 + 0.015, 0, ROOM.z0 - 0.02);
export const homeDoor = new Door({ hinge: [hinge[0], hinge[2]], along: 90, into: 0, width: ROOM.door.x1 - ROOM.door.x0 - 0.03, handle: { r: 0.83, y: 1.02 }, y: ROOM_AT[1] });
/** Kapan satu kelopak gugur. */
export const fall = { at: 1e9, petal: 3, long: 34 };
/** Tempat kelopak itu rebah: di meja, di depan pot dan botol-botol kosong. */
export const LAND = kamar(ROOM.stand.x + 0.192, ROOM.stand.h + 0.006, ROOM.stand.z + 0.045);
/** Titik di tempat tidur, dari tengah kasurnya. */
export const bed = (x: number, y: number, z: number) => v(...kamar(ROOM.bed.x + x, y, ROOM.bed.z + z));
export const MATTRESS = BED.h - 0.015;
/** Letak bunga dan botol kosong di meja lampu. */
export const FLOWER = kamar(ROOM.stand.x + 0.12, ROOM.stand.h + 0.27, ROOM.stand.z - 0.02), EMPTY = kamar(ROOM.stand.x + 0.17, ROOM.stand.h + 0.1, ROOM.stand.z + 0.13);

/** Selimutnya terangkat persis sebanyak dada di bawahnya. */
const rise = (t: number) => (stage.parked(bunga, t) ? 0 : 1.15 * SWELL * bunga.home.scale * bunga.breath(t));
const room = { quilt: null as null | ReturnType<typeof farmhouseRoom>['quilt'] };
/** Titik di atas selimut, ruang set. Dipakai tangan yang diletakkan di situ. */
export const onQuilt = (x: number, z: number, lift = 0.012) => () => bed(x, (room.quilt?.top(x, z) ?? BED.h + 0.16) + lift, z);

stage.add((set) => {
  const r = farmhouseRoom({ sleeper: 0.95 }), g = new T.Group();
  room.quilt = r.quilt;
  g.position.set(ORIGIN[0] + ROOM_AT[0], ORIGIN[1] + ROOM_AT[1], ORIGIN[2] + ROOM_AT[2]);
  g.add(r.group);
  // Botol-botol yang sudah habis, dan bunga di sampingnya.
  for (const [x, z, turn] of [[0.17, 0.12, 0.3], [0.085, 0.145, -0.5]] as const) { const b = medicineBottle({ left: 0 }); b.position.set(ROOM.stand.x + x, ROOM.stand.h + 0.098, ROOM.stand.z + z); b.rotation.y = turn; r.group.add(b); }
  set.add(g);
  const petal = r.flower.petals[fall.petal], home = { p: petal.position.clone(), q: petal.quaternion.clone(), up: petal.parent! }, a = new T.Vector3(), q = new T.Quaternion();
  return (t) => {
    r.door.rotation.y = -homeDoor.open.at(t);
    r.lamp.burn(1 - 0.5 * gust.at(t), t * (1 + gust.at(t) * 0.02)); r.stove.burn(1, t);
    r.quilt.shape(rise(t), cover.up.at(t), cover.knee.at(t), cover.side.at(t));
    r.flower.droop(wilt.at(t));
    r.curtains.forEach((c, i) => c.shape(draught.at(t) * (0.8 + 0.2 * Math.sin(t * 0.09 + i)), t + i * 20));
    // Kelopaknya lepas, melayang bergoyang seperti daun, rebah di meja di antara botol kosong.
    const d = t - fall.at;
    if (d < 0) { if (petal.parent !== home.up) home.up.add(petal); petal.position.copy(home.p); petal.quaternion.copy(home.q); return; }
    if (petal.parent !== r.group) { petal.getWorldPosition(a); petal.getWorldQuaternion(q); r.group.worldToLocal(a); start.p.copy(a); start.q.copy(q); r.group.add(petal); }
    const u = Math.min(1, d / fall.long), end = land.set(LAND[0] - ROOM_AT[0], LAND[1] - ROOM_AT[1], LAND[2] - ROOM_AT[2]), sway = Math.sin(u * 7.5) * 0.034 * (1 - u ** 4), e = u * u * (3 - 2 * u);
    petal.position.set(start.p.x + (end.x - start.p.x) * e + sway, start.p.y + (end.y - start.p.y) * u ** 1.25, start.p.z + (end.z - start.p.z) * e + sway * 0.5);
    petal.quaternion.copy(start.q).slerp(flat, Math.min(1, u * 1.3)).multiply(q.setFromAxisAngle(new T.Vector3(0, 0, 1), sway * 16));
  };
});
const land = new T.Vector3(), start = { p: new T.Vector3(), q: new T.Quaternion() }, flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0.8));
/** Muka Bunga di bantal: mulutnya, dan dahinya, ruang set. */
export const mouthOf = (t: number) => stage.inSet(bunga.part('head', t, [0, -0.075, 0.172])), browOf = (t: number) => stage.inSet(bunga.part('head', t, [0.02, 0.09, 0.15]));
