/**
 * Warga di sekitar panggung: bergerak terus menurut jam film, jadi di adegan mana pun latarnya hidup, dan menoleh kalau ada
 * bunyi keras. Kesibukan siap pakainya ada di activities.ts. Dibuat sesudah semua adegan ditulis, sebelum `stage.open()`.
 */
import * as T from 'three';
import { Human, type BodyKey, type V3 } from '../../sim/acting/human';
import { always } from '../../sim/acting/moves';
import type { At } from '../../sim/acting/things';
import { CAST, type Look } from '../cast';
import type { AnyStage } from './stage';

/** Satu warga. `look` = id di src/studio/cast.ts, `wear` mengganti warna baju atau rambutnya. */
export interface Folk { id: string; look: string; wear?: Partial<Look>; scale?: number; /** benih gerak kecil, beda tiap orang */ seed?: number }
/** Letak sebuah kesibukan di ruang set. `yaw` 0 = menghadap penonton (+z), derajat. */
export interface Spot { x: number; z: number; yaw?: number }
export interface CrowdOpts {
  /** Titik yang ditoleh saat ada bunyi keras. */
  focus?: V3;
  /** Nama bunyi (`stage.cue`) yang membuat warga menoleh. */
  loud?: string[];
  /** Ketukan musik, frame akting. Banjo dan tarian mengikutinya. */
  beat?: number;
}

const DEG = Math.PI / 180;

export class Crowd {
  readonly beat: number;
  /** Warga sudah sibuk sebelum film mulai, dan belum berhenti saat film selesai. */
  readonly from = -24;
  readonly to: number;
  private focus: V3;
  private noises: number[];
  constructor(readonly stage: AnyStage, o: CrowdOpts = {}) {
    this.to = stage.show.length + 30;
    this.beat = o.beat ?? 10;
    this.focus = o.focus ?? [0, 1.6, 0];
    this.noises = stage.heard(o.loud ?? [], 50);
  }

  /** Warga baru di (x, z), menghadap `yaw`. */
  person({ id, look, wear, scale = 1, seed = 1 }: Folk, x: number, z: number, yaw: number, y = 0) {
    const h = new Human(id, { x, y, z, yaw, scale, seed, space: this.stage.ground, elastic: this.stage.elastic, steady: false }), base = CAST.find((c) => c.id === look);
    if (!base) throw new Error(`Pemeran "${look}" tidak ada di src/studio/cast.ts`);
    h.solids = this.stage.solids;
    this.stage.extras.push({ h, look: { ...base, ...wear, scale } });
    return h;
  }
  hen(id: string, x: number, z: number, seed = 1) { return this.stage.stray(id, { x, y: 0, z, yaw: 90, scale: 1, seed }); }
  prop(make: () => T.Object3D, at: At) { this.stage.things.prop(make, at); }
  /** Titik ruang set → dunia. */
  world(p: T.Vector3) { return this.stage.world(p); }

  /** Rumus dari frame akting, sepanjang film. */
  always(h: Human, key: BodyKey, fn: (t: number) => number, set = false) { return always(h, key, this.from, this.to, fn, set); }
  /** Letaknya di lantai mengikuti `at`, menggantikan pose. */
  walk(h: Human, at: (t: number) => T.Vector3) {
    this.always(h, 'x', (t) => at(t).x, true);
    return this.always(h, 'z', (t) => at(t).z, true);
  }
  /** Wajah berganti-ganti sepanjang film, kira-kira tiap `every` frame. */
  moods(h: Human, faces: string[], every = 34, late = 0) {
    for (let t = this.from + late, i = 0; t < this.to; t += every * (0.75 + 0.5 * ((i * 0.37) % 1)), i++) h.look(t, faces[i % faces.length], 2.5);
    return h;
  }
  /** Bunyi keras di panggung: menoleh sebentar, lalu kembali ke urusannya. `late` = frame sampai ia sadar. */
  nosy(h: Human, late: number, faces = ['sadar.1', 'bingung.1', 'tawa.2']) {
    this.noises.forEach((t, i) => { h.gaze(t + late, this.focus, 0.75, 2).look(t + late, faces[i % faces.length], 2).kick(t + late, 'hsq', 0.08, 5, 4).gaze(t + late + 26, null); });
    return h;
  }

  /** Ukuran di satu tempat: `at(kiri, tinggi, depan)` = titik ruang set di sekitar (x, z), diputar `yaw`. */
  frame({ x, z, yaw = 0 }: Spot) {
    const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
    return (left: number, y: number, ahead: number) => new T.Vector3(x + left * c + ahead * s, y, z - left * s + ahead * c);
  }
}
