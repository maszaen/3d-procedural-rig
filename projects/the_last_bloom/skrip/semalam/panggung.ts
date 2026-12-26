/**
 * Semalam · tempat dan pemain. Titik nol di tengah gudang obat benteng, di tanah. Tiga tempatnya satu ruang yang sama: gudang di
 * titik nol, kamar Bunga satu kilometer di selatan, dan Jembatan Redrock di antaranya. Waktu dalam frame film (24 per detik).
 */
import * as T from 'three';
import { ROOM_SOLIDS } from 'rigmo/assets/farmhouse';
import { STORE, STORE_SOLIDS } from 'rigmo/assets/storehouse';
import { solidBox } from 'rigmo/sim/acting/anatomy';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { Lamps } from 'rigmo/studio/acting/lamps';
import { Stage } from 'rigmo/studio/acting/stage';
import LINES from './ucapan.json';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export type LineId = keyof typeof LINES;
export const stage = new Stage<LineId>({ id: 'tlb_02_semalam', origin: [198.5, 0, -105], pace: 1, seed: 1888, far: 90, lines: LINES as unknown as Record<LineId, Line> });
export const { show, bursts, cue, inSet, world, origin: ORIGIN } = stage;
export const { say, secs, queue, on } = stage.dialog;
export const { prop } = stage.things;
export const lamps = new Lamps(stage, { glows: 4, beams: 2 });

/* ───────── Tempat ───────── */

/** Lantai gudang, dan sisi atas mejanya. */
export const F = -STORE.ground, DESK = F + STORE.desk.h;
/** Kamar Bunga: titik nol kamarnya di ruang set. `kamar(x, y, z)` = titik di kamar itu. */
export const ROOM_AT: V3 = [151.1 - ORIGIN[0], 0.6, 1039.5 - ORIGIN[2]];
export const kamar = (x: number, y: number, z: number): V3 => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + z];
/** Jembatan: lantainya, garis tengahnya, ujung timur (benteng) dan ujung barat (hutan, jalan pulang). */
export const DECK = { y: 3.2, z: 22.5 - ORIGIN[2], east: 178 - ORIGIN[0], west: 134 - ORIGIN[0] };

for (const [name, [x, y, z], size] of STORE_SOLIDS) stage.solids.push({ ...solidBox(name, [x, y + F, z], size), drawn: true });
for (const [name, [x, y, z], size] of ROOM_SOLIDS) stage.solids.push({ ...solidBox(name, kamar(x, y, z), size), drawn: true, ...(name === 'kasur' && { soft: 0.12 }) });
for (const s of [1, -1]) {
  const z = DECK.z + s * 3.35;
  stage.solids.push(solidBox('pagar atas', [(DECK.east + DECK.west) / 2, DECK.y + 1.04, z], [44, 0.08, 0.08]), solidBox('pagar bawah', [(DECK.east + DECK.west) / 2, DECK.y + 0.53, z], [44, 0.06, 0.06]));
}

/* ───────── Pemain ───────── */

/** Yang tidak sedang bermain diparkir di sini. */
export const AWAY = 120;
const person = (id: string, look: string, scale: number, seed: number) => stage.person(id, { look, x: AWAY, z: seed, yaw: 0, scale, seed, stride: 3, spot: false });
export const jack = person('jack', 'farmer_jack', 1, 1);
export const captain = person('kapten', 'redrock_captain', 1.05, 7);
export const sergeant = person('sersan', 'redrock_sergeant', 1.1, 4);
export const wife = person('istri', 'farmer_wife', 0.95, 5);
export const bunga = person('bunga', 'farmer_bunga', 0.66, 6);
export const recruit = person('rekrut', 'redrock_recruit', 0.95, 9);
export const guard = person('penjaga', 'redrock_private', 1, 12);
/** Prajurit lain di benteng: hanya ada di film ini, tidak di daftar pemeran Studio. */
const crowd = new Crowd(stage), soldier = (id: string, look: string, scale: number, seed: number, wear = {}) => crowd.person({ id, look, scale, seed, wear }, AWAY, seed, 0);
export const veteran = soldier('dadu_tua', 'redrock_veteran', 1.02, 36), joker = soldier('dadu_muda', 'redrock_drummer', 1.03, 31), towerL = soldier('menara_kiri', 'redrock_private', 1.02, 42, { hair: '#5b3a24' }), towerR = soldier('menara_kanan', 'redrock_recruit', 1.03, 47, { hair: '#3a2a20' }), porch = soldier('serambi', 'redrock_private', 1, 53);
/** Pos jaga di ujung barat jembatan: orang lain, bukan yang di benteng. */
export const west1 = soldier('barat_1', 'redrock_private', 1.03, 57, { hair: '#7a5230' }), west2 = soldier('barat_2', 'redrock_recruit', 1.0, 61, { hair: '#2b1d16' }), west3 = soldier('barat_3', 'redrock_veteran', 1.0, 66, {});
export const SOLDIERS = [veteran, joker, towerL, towerR, porch, west1, west2, west3];
/** Keluar dari gambar mulai frame `t`. */
export const leave = (t: number, ...who: Human[]) => { for (const h of who) h.pose(t, { x: AWAY }, 1, 'cut'); };

/* ───────── Benda yang berpindah tangan ───────── */

/** Satu benda, satu daftar siapa yang memegangnya dan kapan. Di luar itu benda tidak terlihat. */
export class Handover {
  private list: Array<{ from: number; to: number; at: (t: number) => { p: T.Vector3; q?: T.Quaternion; s?: number } | null }> = [];
  constructor(make: () => T.Object3D) { prop(make, (t) => this.at(t)); }
  give(from: number, to: number, at: (t: number) => { p: T.Vector3; q?: T.Quaternion; s?: number } | null) { this.list.push({ from, to, at }); return this; }
  at(t: number) { const h = this.list.find((q) => t >= q.from && t < q.to); return h ? h.at(t) : null; }
}
/** Rebah di atas meja atau lantai, muka ke atas, diputar `turn` derajat. */
export const lying = (turn = 0) => new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, (turn * Math.PI) / 180));
/** Halus dari 0 ke 1 antara frame `a` dan `b`. */
export const ramp = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
