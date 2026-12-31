/**
 * Pemain kartun. Sutradara menulis pose dan waktunya, mesin mengurus sisanya: ancang-ancang dan pantulan, langkah kaki,
 * lutut dan siku, tangan yang menempel ke benda, kepala yang tertinggal, topi yang terlontar. Hasilnya `WorldPose` dan
 * angka wajah, digambar oleh `StickmanView` yang sama dengan semua film.
 *
 * Waktu dalam FRAME. Letak dalam ruang set (meter), sudut dalam derajat, hadap 0 = +z dan 90 = +x.
 * Tangan ditulis [luar, atas, depan] dari bahu dalam panjang lengan: [0.15, -0.95, 0.05] menggantung, [0, 0, 1] lurus ke depan.
 * Kaki bebas ditulis sama, dari pinggul dalam panjang tungkai.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { clamp, lerp, smoothNoise, smoothstep } from '../mathx';
import { characterMaterial } from '../toon';
import { createWorldPose, rebuildDerivedJoints, type WorldPose } from '../worldPose';
import type { StickmanView } from '../view';
import type { FaceExtra, FaceParams } from '../face';
import { fingertips, HandModel, type HandPose } from '../../assets/hand';
import { clearArm, JOINT, type Bone, type Room, type Solid } from './anatomy';
import { Channel, Channels, reach, type Snap } from './curve';
import { CALM, FACES, type FaceKey } from './faces';
import { HAND_CALM, HAND_SHAPES, type HandKey, type HandShape } from './handshapes';
import { lungs, swell } from './chest';
import { mixFrames, takeFrame, type BodyTake, type TakeFrame } from './take';

export type V3 = [number, number, number];
/** Setengah lama kepala menyapu dari satu bahu ke bahu lain, frame. */
const SWEEP = 6;
const DEG = Math.PI / 180, ARM = DIM.upperArm + DIM.foreArm, LEG = DIM.L;
const REST: V3 = [0.2, -0.95, 0.08];

const BODY = {
  /** letak kaki di lantai, tinggi lantai + lompatan, hadap */
  x: 0, y: 0, z: 0, yaw: 0,
  /** 1 = tungkai lurus, 0.5 = jongkok dalam */
  hip: 0.965,
  /** pinggul bergeser dari kaki: ke kiri tokoh, ke depan */
  ox: 0, oz: 0,
  /** seluruh badan condong dari pergelangan: depan +, kiri + */
  lean: 0, roll: 0,
  /** badan atas: membungkuk +, miring kiri +, puntir kiri + */
  bend: 0, side: 0, twist: 0,
  /** badan berputar di pinggul: salto depan +, guling kanan +, berputar kiri + */
  spin: 0, tumble: 0, turn: 0,
  /** kepala terhadap hadap: menoleh kiri +, mendongak +, miring kiri +. `neck` = leher memanjang (m) */
  hy: 0, hp: 0, hr: 0, neck: 0,
  /** regang + dan gepeng −: seluruh badan, kepala. `sqa` = 1: badan diregang searah tulang punggungnya, bukan ke atas */
  sq: 0, hsq: 0, sqa: 0,
  /** jarak kaki dari tengah, dan kaki kiri di depan + */
  stance: 0.095, stag: 0,
  /** jinjit, derajat */
  tip: 0,
  lx: REST[0], ly: REST[1], lz: REST[2], lr: Math.hypot(...REST), le: 0,
  rx: REST[0], ry: REST[1], rz: REST[2], rr: Math.hypot(...REST), re: 0,
  /** kaki bebas: bobot 0..1, letak dari pinggul, arah jari (derajat, naik +) */
  lw: 0, lfx: 0.05, lfy: -0.98, lfz: 0.02, lfr: 0.98, lft: -25,
  rw: 0, rfx: 0.05, rfy: -0.98, rfz: 0.02, rfr: 0.98, rft: -25,
  /** 1 = lepas dari lantai: kaki tidak melangkah dan memakai letak bebas */
  air: 0,
  /** ayunan tangan saat berjalan, dan gerak napas */
  swing: 1, life: 1,
  /** dada mengembang: 0 kosong, 1 tarikan paling dalam. `paced` 1 = napasnya sudah ditulis (`breathe`), napas bawaannya diam */
  puff: 0, paced: 0,
  /** langkah lebih tinggi (mengendap, berbaris) */
  high: 0,
  /** topi: terangkat (m) dan miring ke depan (derajat), misalnya menutup mata saat tidur */
  hat: 0, hatT: 0,
};
/**
 * Berdiri itu istirahat: lututnya lurus, lengannya menggantung, beratnya di tengah telapak. Angkanya dari sikap diam mesin langkah
 * aplikasi. Berlaku untuk badan sungguhan; badan karet kartun memakai angka di atas.
 */
const STANDING: Partial<typeof BODY> = { hip: 0.998, stance: 0.085, lx: 0.091, ly: -0.989, lz: 0.036, lr: 0.994, rx: 0.091, ry: -0.989, rz: 0.036, rr: 0.994 };
/** Lutut orang berdiri tidak ditekuk tanpa alasan: `hip` 0,95 sampai 1 hampir lurus. Jongkok, duduk, dan berlutut (di bawah 0,88) apa adanya. */
const upright = (hip: number) => (hip < 0.88 ? hip : hip < 0.95 ? 0.88 + (hip - 0.88) * 1.5 : 0.985 + (hip - 0.95) * 0.3);
/** Garis berat orang berdiri jatuh di tengah telapaknya, sekian meter di depan mata kaki. */
export const MIDFOOT = 0.033;
export type BodyKey = keyof typeof BODY;
export type Pose = Partial<Record<BodyKey, number>> & {
  /** tangan kiri, kanan, atau keduanya bercermin */
  L?: V3; R?: V3; A?: V3;
  /** kaki kiri dan kanan lepas dari lantai */
  LF?: V3; RF?: V3;
  /** wajah */
  face?: string;
};

export type Limb = 'L' | 'R' | 'LF' | 'RF';
/** Bagian tangan berjari yang menyentuh sasarannya: tengah telapak, ujung jempol dan telunjuk yang mencubit, ujung telunjuk saja, atau lekuk kelingking yang mengait. */
export type Touch = 'palm' | 'pinch' | 'wrist' | 'index' | 'little';
interface Pin { limb: Limb; t0: number; t1: number; in: number; out: number; at: (t: number) => T.Vector3; space: 'set' | 'world'; stretch: number; pitch?: number | ((t: number) => number); by: Touch; along?: (t: number) => T.Vector3; tool?: boolean }
interface Hop { t0: number; t1: number; h: number }
interface Layer { key: BodyKey; t0: number; t1: number; in: number; out: number; add: boolean; fn: (t: number, u: number) => number }
interface Gaze { t: number; d: number; to: GazeAt; head: number }
/** Bentuk mulut saat bicara: terbuka 0..1, membulat 0..1. */
export interface Mouth { open: number; round: number }
interface Talk { t0: number; t1: number; at: (t: number) => Mouth; nod: number }
interface Performance { /** bertahan di sikap terakhirnya sampai gerak berikutnya */ hold?: boolean; take: BodyTake; /** sampai kapan dipakai: habisnya, atau saat pose badan berikutnya mengambil alih */ end: number; arrive: number; in: number; out: number; arms: [number, number]; limbs?: number | [number, number]; /** badan lemas: kepalanya juga dari rekamannya, sampai `until`, lalu beralih selama `out` */ limp?: { until: number; out: number }; steps: Array<{ t: number; side: 'L' | 'R' }>; layers: Layer[] }
/** Pose dengan salah satu angka ini memindahkan badannya, jadi rekaman gerak yang masih berjalan berakhir di situ. */
const BODILY: BodyKey[] = ['x', 'z', 'yaw', 'hip', 'oz', 'air', 'lw', 'rw', 'spin', 'tumble', 'turn'];
export type GazeAt = null | V3 | ((t: number) => T.Vector3);

export interface HumanOpts {
  x: number; y?: number; z: number; yaw: number;
  scale?: number;
  /** benih gerak kecil, supaya dua tokoh tidak bernapas bersamaan */
  seed?: number;
  /** tempat berdiri yang ikut bergerak (gerobak, kereta) */
  space?: (t: number) => T.Matrix4;
  height?: number;
  /** badan karet kartun lama: sendi bebas berputar, lengan bisa memanjang, tangannya bola tanpa jari */
  elastic?: boolean;
  /** Lama satu langkah dibanding langkah kartun: 1 = secepat kilat, 3 = orang berjalan biasa di 24 frame per detik. */
  stride?: number;
  /** Bayangan bundar di bawah kaki. Matikan untuk yang berdiri di papan sempit atau di udara. */
  spot?: boolean;
  /** Siku yang harus berpindah sisi berputar halus selama beberapa frame, tidak meloncat. Bawaan: nyala untuk badan sungguhan. Matikan untuk orang jauh di latar dan pencari pegangan. */
  steady?: boolean;
}

const Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
const qa = new T.Quaternion(), qb = new T.Quaternion(), qBody = new T.Quaternion(), qYaw = new T.Quaternion(), qChest = new T.Quaternion();
const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vd = new T.Vector3(), pole = new T.Vector3(), goal = new T.Vector3();
const qSpace = new T.Quaternion(), one = new T.Vector3(), eul = new T.Euler(), mInv = new T.Matrix4(), vs = new T.Vector3();

/** Dua ruas dengan batas regang. Lebih jauh dari jangkauan = lurus dan memanjang, seperti karet. */
function limb(root: T.Vector3, to: T.Vector3, l1: number, l2: number, poleDir: T.Vector3, stretch: number, mid: T.Vector3, end: T.Vector3) {
  const L = l1 + l2, dir = vc.subVectors(to, root);
  let d = dir.length();
  if (d < 1e-5) { dir.set(0, -1, 0); d = 1e-5; } else dir.multiplyScalar(1 / d);
  if (d >= L * 0.9995) {
    const long = Math.min(d, L * Math.max(0.9995, stretch));
    end.copy(root).addScaledVector(dir, long);
    mid.copy(root).addScaledVector(dir, (long * l1) / L);
    return;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 0.03);
  const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sin = Math.sqrt(1 - cos * cos);
  vd.copy(poleDir).addScaledVector(dir, -poleDir.dot(dir));
  if (vd.lengthSq() < 1e-8) vd.set(0, 0, 1).addScaledVector(dir, -dir.z);
  vd.normalize();
  mid.copy(root).addScaledVector(dir, l1 * cos).addScaledVector(vd, l1 * sin);
  end.copy(root).addScaledVector(dir, d);
}

/** Ke mana siku menunjuk saat tangan di `h` (dari bahu, dalam panjang lengan, x ke luar): menggantung = ke belakang, di depan = ke bawah, terangkat = ke samping. */
function elbowSide(h: T.Vector3, out: T.Vector3) {
  const high = smoothstep(-0.25, 0.75, h.y), front = smoothstep(0.1, 0.6, h.z) * (1 - high);
  return out.set(0.52, -0.42, -0.74).lerp(vb.set(0.5, -0.86, -0.12), front).lerp(vb.set(0.86, -0.25, 0.12), high);
}
const from_ = new T.Vector3(), to_ = new T.Vector3(), mid_ = new T.Vector3();
/** Tangan berpindah dari `at` ke `to` sejauh `w`: melengkung mengitari bahu lewat depan badan, tidak pernah lurus menembus dekat ketiak. */
function arcHand(at: T.Vector3, to: T.Vector3, w: number, shoulder: T.Vector3, chestQ: T.Quaternion, sd: number) {
  if (w >= 1) return at.copy(to);
  from_.subVectors(at, shoulder); to_.subVectors(to, shoulder);
  const a = from_.length() || 1e-4, b = to_.length() || 1e-4;
  from_.multiplyScalar(1 / a); to_.multiplyScalar(1 / b);
  const wide = smoothstep(0.25, 1.4, 1 - from_.dot(to_));
  mid_.addVectors(from_, to_).multiplyScalar(0.5);
  if (wide > 0) mid_.lerp(tip.set(0.42 * sd, 0.02, 0.9).applyQuaternion(chestQ), wide);
  mid_.normalize();
  const dir = from_.multiplyScalar((1 - w) * (1 - w)).addScaledVector(mid_, 2 * w * (1 - w)).addScaledVector(to_, w * w).normalize();
  return at.copy(shoulder).addScaledVector(dir, lerp(a, b, w) * (1 - 0.2 * wide * 4 * w * (1 - w)));
}

/** Condong yang dibawa ke gerak badan berikutnya habis pelan-pelan, frame: badannya tidak ditegakkan dalam satu sentakan. */
const LEAN_OUT = 11;
const FOOT = 5, ROW = FOOT * 2 + 4;
/** Lama kedua telapak sama-sama menapak di antara dua langkah orang berjalan, frame. */
const BOTH = 2.2;
/** Lengan berjari: siku ke pergelangan, dan pergelangan ke tengah telapak. */
const WRIST = 0.252, GRASP = new T.Vector3(0, -0.013, 0.058), SIDES = ['L', 'R'] as const;
const qh = new T.Quaternion(), hx = new T.Vector3(), hy_ = new T.Vector3(), hz = new T.Vector3(), basis = new T.Matrix4(), tip = new T.Vector3();
/** Tatapan dan pegangan boleh dihitung dari badan tokoh lain, jadi satu hitungan bisa berjalan di tengah hitungan lain. Angka sementaranya disimpan dulu. */
const SCRATCH = [qa, qb, qBody, qYaw, qChest, qSpace, qh, va, vb, vc, vd, pole, goal, one, vs, hx, hy_, hz, tip, mInv, basis, from_, to_, mid_] as Array<{ clone(): unknown; copy(o: never): unknown }>;
const inside: Human[] = [];
/** Siku berganti sisi selama 2 × `SPAN` frame. `JUMP` = beda sudut antar frame yang dianggap ganti sisi, radian. */
const SPAN = 6, JUMP = 20 * DEG;
/** Lebih dari 0 = sedang menghitung lengan mentah di frame lain. Semua tokoh dihitung di badan bayangannya, supaya hitungan yang sedang berjalan tidak tertimpa. */
let rough = 0;

/** Lengan yang searah `axis` dengan siku ke arah `side`, tegak lurus. */
interface Bow { axis: T.Vector3; side: T.Vector3 }

export class Human {
  readonly body = new Channels<BodyKey>(BODY);
  readonly face = new Channels<FaceKey>(CALM);
  /** Jari dan pergelangan, kiri lalu kanan. */
  readonly hands = [new Channels<HandKey>(HAND_CALM), new Channels<HandKey>(HAND_CALM)] as const;
  readonly home: Required<Pick<HumanOpts, 'x' | 'y' | 'z' | 'yaw' | 'scale' | 'seed'>>;
  /** Catatan ganti wajah [frame, nama], untuk menaruh suara di saat yang sama. */
  readonly looks: Array<[number, string]> = [];
  private pins: Pin[] = [];
  private hops: Hop[] = [];
  private layers: Layer[] = [];
  private gazes: Gaze[] = [];
  private blinks: Array<[number, number]> = [];
  private talks: Talk[] = [];
  private takes: Performance[] = [];
  /** Saat pose dipotong langsung. Yang tertinggal (tangan, kepala, topi, langkah) tidak boleh terbawa melewatinya. */
  private cuts: number[] = [];
  private rows?: Float32Array;
  private lands: Array<{ t: number; side: 'L' | 'R' }> = [];
  private from = 0;
  private to = 0;
  space?: (t: number) => T.Matrix4;
  /** Tinggi permukaan di (x, z) ruang set, `on` = tinggi pijakan tokoh ini sekarang (yang jauh di atasnya bukan pijakannya). Bila diisi, telapak, ujung sepatu,
   *  dan tangan tidak pernah turun di bawahnya, juga di tengah jatuh, duduk, atau berguling. */
  surface?: (x: number, z: number, on: number) => number;
  /** hasil hitungan terakhir */
  readonly wp: WorldPose = createWorldPose();
  readonly params = { ...CALM } as FaceParams & FaceExtra;
  /** Putaran kedua tangan di dunia (ruang tangan: lihat src/assets/hand.ts), hanya untuk badan yang berjari. */
  readonly handQ = [new T.Quaternion(), new T.Quaternion()] as const;
  /** Rekaman sudut sendi setelah IK, sebelum pose dipakai oleh pemeran dan propertinya. */
  recordedPose?: (t: number, pose: WorldPose, hands: readonly T.Quaternion[]) => void;
  readonly elastic: boolean;
  readonly stride: number;
  readonly spot: boolean;
  readonly steady: boolean;
  /** Benda padat di sekitar tokoh, ruang set. Lengannya selalu lewat di luar benda-benda ini. */
  solids: readonly Solid[] = [];
  /** Tatapan yang sedang berlaku: sudut dari arah pandang ke sasarannya, derajat. Untuk pemeriksa film. */
  readonly sight = { on: false, miss: 0 };
  version = 0;
  squash = { body: 0, head: 0, neck: 0, hat: 0, hatX: 0, hatZ: 0, hatT: 0, floor: 0, armL: 1, armR: 1 };

  constructor(readonly id: string, o: HumanOpts) {
    this.home = { x: o.x, y: o.y ?? 0, z: o.z, yaw: o.yaw, scale: o.scale ?? 1, seed: o.seed ?? 1 };
    this.space = o.space;
    this.elastic = o.elastic ?? false;
    this.stride = o.stride ?? 1;
    this.spot = o.spot ?? true;
    this.steady = o.steady ?? !this.elastic;
    if (!this.elastic) for (const [k, v] of Object.entries(STANDING) as Array<[BodyKey, number]>) this.body.ch[k] = new Channel(v);
    for (const [k, v] of [['x', o.x], ['y', o.y ?? 0], ['z', o.z], ['yaw', o.yaw]] as Array<[BodyKey, number]>) this.body.ch[k] = new Channel(v);
  }

  /* ───────── menulis akting ───────── */

  /** Berpindah ke pose ini mulai frame `t`, sampai dalam `d` frame. */
  pose(t: number, p: Pose, d = 4, kind: Snap = 'snap') {
    const { L, R, A, LF, RF, face, ...rest } = p;
    // Pose badan sesudah sikap yang ditahan: ia melepas sikap itu dan pindah ke posenya.
    for (const k of this.takes) if (k.hold && t >= k.take.to - 0.01 && t < k.end && (kind === 'cut' || LF || RF || BODILY.some((b) => b in rest))) { k.end = t; k.out = Math.max(4, d); for (const l of k.layers) l.t1 = t; }
    // Adegan baru di tempat lain (`cut` dengan x dan z): rekaman yang masih tersisa dari adegan sebelumnya berhenti di potongannya.
    if (kind === 'cut' && 'x' in rest && 'z' in rest) for (const k of this.takes) if (k.take.from < t && k.end + k.out > t) { k.end = Math.min(k.end, t); k.out = 0; for (const l of k.layers) l.t1 = Math.min(l.t1, t - 0.001); }
    const playing = this.takes.filter((k) => t > k.take.from + 0.6 && t < Math.min(k.end, k.hold ? k.take.to : 1e9) - 0.01).pop();
    if (playing && (kind === 'cut' || LF || RF || BODILY.some((k) => k in rest))) {
      if (kind === 'cut' || t < playing.arrive - 16) throw new Error(`${this.id}: pose badan di frame ${t.toFixed(1)}, di tengah rekaman geraknya (sampai ${playing.arrive.toFixed(0)}). Akhiri rekamannya sebelum itu (until).`);
      playing.end = t;
      for (const l of playing.layers) l.t1 = t;
    }
    if (kind === 'cut') this.cuts.push(t);
    this.body.to(t, rest, d, kind);
    const hand = (side: 'l' | 'r', v: V3) => this.body.to(t, { [`${side}x`]: v[0], [`${side}y`]: v[1], [`${side}z`]: v[2], [`${side}r`]: Math.hypot(...v) } as Pose, d, kind);
    const foot = (side: 'l' | 'r', v: V3) => this.body.to(t, { [`${side}fx`]: v[0], [`${side}fy`]: v[1], [`${side}fz`]: v[2], [`${side}fr`]: Math.hypot(...v), [`${side}w`]: 1 } as Pose, d, kind);
    if (A) { hand('l', A); hand('r', A); }
    if (L) hand('l', L);
    if (R) hand('r', R);
    if (LF) foot('l', LF);
    if (RF) foot('r', RF);
    if (face) this.look(t, face, Math.min(d, 3));
    return this;
  }
  /** Bentuk jari dan pergelangan: `hand(t, 'R', 'cubit', 4, { flex: 20 })`. `A` = kedua tangan. Yang tidak ditulis di `more` mengikuti bentuknya. */
  hand(t: number, side: 'L' | 'R' | 'A', shape: HandShape, d = 4, more: Partial<Record<HandKey, number>> = {}, kind: Snap = 'soft') {
    const p = { roll: 0, flex: 0, dev: 0, ...HAND_SHAPES[shape], ...more };
    for (const i of side === 'A' ? [0, 1] : [side === 'L' ? 0 : 1]) this.hands[i].to(t, p, d, kind);
    return this;
  }
  /** Hanya pergelangannya, bentuk jarinya tetap. */
  wrist(t: number, side: 'L' | 'R' | 'A', p: Partial<Record<HandKey, number>>, d = 4, kind: Snap = 'soft') {
    for (const i of side === 'A' ? [0, 1] : [side === 'L' ? 0 : 1]) this.hands[i].to(t, p, d, kind);
    return this;
  }
  /** Tangan kembali menggantung. */
  rest(t: number, d = 6, kind: Snap = 'snap') {
    return this.pose(t, { A: REST, le: 0, re: 0 }, d, kind);
  }
  /** Kaki kembali menapak. */
  plant(t: number, d = 3) {
    this.body.to(t, { lw: 0, rw: 0, air: 0 }, d, 'soft');
    return this;
  }
  /** Ganti wajah. `more` menambah atau menimpa angka wajahnya. */
  look(t: number, name: string, d = 2.5, more: Partial<Record<FaceKey, number>> = {}, kind: Snap = 'snap') {
    const p = FACES[name];
    if (!p) throw new Error(`Ekspresi "${name}" tidak ada`);
    const full: Partial<Record<FaceKey, number>> = {};
    for (const k of Object.keys(CALM) as FaceKey[]) if (k !== 'lookX' && k !== 'lookY' && k !== 'phase' && k !== 'lickX') full[k] = (p as Record<string, number>)[k] ?? CALM[k];
    this.face.to(t, { ...full, ...more }, d, kind);
    this.looks.push([t, name]);
    return this;
  }
  /** Mata menuju sasaran. `head` = seberapa kepala ikut menoleh (0..1). null = lepas. */
  gaze(t: number, to: GazeAt, head = 0, d = 2) {
    this.gazes.push({ t, d, to, head });
    return this;
  }
  blink(t: number, frames = 3) {
    this.blinks.push([t, frames]);
    return this;
  }
  /** Bicara dari `t0` sampai `t1`. `at` memberi bentuk mulut, `nod` = seberapa kepala ikut mengangguk di suku kata keras. */
  talk(t0: number, t1: number, at: (t: number) => Mouth, nod = 1) {
    this.talks.push({ t0, t1, at, nod });
    return this;
  }
  /** Gerak kecil orang yang sedang menyimak atau menunggu: berat badan pindah, kepala dan tangan tidak pernah diam. */
  fidget(t0: number, t1: number, amp = 1) {
    const s = this.home.seed;
    for (let t = t0 + 3 + (s % 5), i = 0; t < t1 - 4; t += 9 + ((i * 7 + s * 3) % 8), i++) {
      const k = i % 2 ? 1 : -1;
      this.kick(t, 'hr', 2.6 * k * amp, 1.1, 9).kick(t + 2, 'hp', (i % 3 ? -2.4 : 2) * amp, 1.5, 7).kick(t, 'ox', 0.012 * k * amp, 0.9, 10).kick(t + 1, i % 3 === 1 ? 'ly' : 'ry', 0.045 * amp, 1.6, 7);
    }
    return this;
  }
  /** Tangan atau kaki menempel ke titik yang boleh bergerak. */
  pin(limb: Limb, t0: number, t1: number, at: V3 | ((t: number) => T.Vector3), o: { in?: number; out?: number; space?: 'set' | 'world'; stretch?: number; /** arah jari kaki, derajat, naik + */ pitch?: number | ((t: number) => number); by?: Touch; /** batang yang digenggam: arahnya di dunia, dari kelingking ke jempol. Panjangnya 0..1 = seerat apa: 0 = pergelangannya bebas, dipakai saat genggamannya berputar */ along?: (t: number) => T.Vector3; /** yang digenggam punya ujung dan pangkal (pisau, palu): genggamannya tidak pernah dibalik demi pergelangan yang lebih nyaman */ tool?: boolean } = {}) {
    const p = Array.isArray(at) ? new T.Vector3(...at) : null;
    this.pins.push({ limb, t0, t1, in: o.in ?? 3, out: o.out ?? 3, at: p ? () => p : (at as (t: number) => T.Vector3), space: o.space ?? 'set', stretch: o.stretch ?? 1.18, pitch: o.pitch, by: o.by ?? 'palm', along: o.along, tool: o.tool });
    return this;
  }
  /** Pegangan yang baru saja ditulis. Akhirnya boleh digeser sesudahnya. */
  get newest(): Pin { return this.pins[this.pins.length - 1]; }
  /** Melompat setinggi `h` meter. Ancang-ancang dan mendaratnya ditulis di pose. */
  hop(t0: number, frames: number, h: number) {
    this.hops.push({ t0, t1: t0 + frames, h });
    return this;
  }
  /** Gerak dari rumus di atas pose: `fn(frame sejak t0, 0..1)`. */
  layer(key: BodyKey, t0: number, t1: number, fn: (t: number, u: number) => number, o: { in?: number; out?: number; set?: boolean } = {}) {
    this.layers.push({ key, t0, t1, in: o.in ?? 2, out: o.out ?? 3, add: !o.set, fn });
    return this;
  }
  /**
   * Badannya mengikuti rekaman gerak ini (lihat travel.ts): kaki, pinggul, punggung, dan ayunan lengan. `arms` = seberapa lengan kiri dan
   * kanan ikut, sisanya milik posenya. Tatapan, wajah, pegangan tangan, dan `bend`, `side`, `twist` tetap berlaku di atasnya.
   */
  perform(take: BodyTake, o: { /** bertahan di sikap terakhirnya sampai gerak badan berikutnya */ hold?: boolean; in?: number; out?: number; arrive?: number; arms?: [number, number]; /** lama kedua lengannya beralih dari posenya ke rekaman, frame. Tanpa ini ikut `in` */ limbs?: number | [number, number]; limp?: Performance['limp']; steps?: Performance['steps'] } = {}) {
    const { from: t0, to: last } = take, t1 = o.hold ? 1e7 : last, set = { set: true, in: 0, out: 0 }, end = take.at(last), f = takeFrame(), first = this.layers.length;
    const layer = (k: BodyKey, fn: (q: TakeFrame) => number) => this.layer(k, t0, t1, (q) => fn(take.at(t0 + q, f)), set), s = this.home.scale, hip = (q: TakeFrame) => ((q.pelvis.y - q.floor) / s - DIM.ankleH) / LEG;
    // Letak dan tinggi pinggulnya berangkat dari pose terakhirnya: di frame pertama rekamannya beratnya sudah mulai pindah.
    const rise = o.in ?? 5, ease = (q: number) => { const u = rise > 0 ? Math.min(1, q / rise) : 1; return u * u * (3 - 2 * u); }, x0 = this.get('x', t0 - 1e-3), z0 = this.get('z', t0 - 1e-3);
    this.layer('x', t0, t1, (q) => { const k = take.at(t0 + q, f); return lerp(x0, k.pelvis.x - Math.sin(k.yaw) * MIDFOOT * s, ease(q)); }, set);
    this.layer('z', t0, t1, (q) => { const k = take.at(t0 + q, f); return lerp(z0, k.pelvis.z - Math.cos(k.yaw) * MIDFOOT * s, ease(q)); }, set);
    layer('y', (q) => q.floor); layer('yaw', (q) => q.yaw / DEG);
    const low = this.get('hip', t0 - 1e-3);
    this.layer('hip', t0, t1, (q) => lerp(low, hip(take.at(t0 + q, f)), ease(q)), set);
    // Kaki yang tadinya ditaruh bebas (di atas meja, berlutut) dan geseran pinggul pose duduknya diserahkan ke geraknya.
    const loose = (['air', 'lw', 'rw', 'ox', 'oz', 'lean', 'lft', 'rft'] as BodyKey[]).filter((k) => !this.elastic && Math.abs(this.body.ch[k].at(t0)) > 1e-3);
    for (const k of loose) { const v0 = this.body.ch[k].at(t0); this.layer(k, t0, t1, k === 'lean' && t1 - t0 > LEAN_OUT ? (q) => v0 * (1 - reach('soft', q / LEAN_OUT)) : (q) => v0 * (1 - ease(q)), set); }
    // Sikap yang ditahan, atau rekaman yang baru saja habis, langsung beralih ke gerak ini tanpa kembali dulu ke pose berdirinya.
    for (const k of this.takes) if (k.take.from < t0 && k.end + k.out > t0) { k.end = t0 + (o.in ?? 5); k.out = 0; for (const l of k.layers) l.t1 = t0; }
    this.takes.push({ take, hold: o.hold, end: t1, arrive: o.arrive ?? last, in: o.in ?? 5, out: o.out ?? 8, arms: o.arms ?? [1, 1], limbs: o.limbs, limp: o.limp, steps: o.steps ?? [], layers: this.layers.slice(first) });
    // Tempat berhentinya sudah berlaku sejak awal, tertutup rekamannya, supaya pose yang ditulis sebelum rekamannya habis menang.
    this.body.to(t0 + 0.02, { x: end.pelvis.x - Math.sin(end.yaw) * MIDFOOT * s, z: end.pelvis.z - Math.cos(end.yaw) * MIDFOOT * s, y: end.floor, yaw: end.yaw / DEG, hip: Math.min(STANDING.hip!, hip(end)), stance: DIM.hipHalf, stag: 0, ...Object.fromEntries(loose.map((k) => [k, 0])) }, 0.01, 'cut');
    return this;
  }
  /** Letak kedua mata kaki (ruang set) kalau rekaman gerak baru saja habis di frame `t`, supaya rekaman berikutnya berangkat dari situ. */
  footing(t: number): [T.Vector3, T.Vector3] | null {
    const k = this.takes.filter((q) => q.take.from < t && q.end <= t + 0.01 && q.end > t - 3.5 && this.cutBefore(t) < q.end - 0.02).pop();
    if (!k) return null;
    const q = k.take.at(k.end), at = (i: 0 | 1) => q.ankle[i].clone().multiplyScalar(this.home.scale).add(q.pelvis);
    return [at(0), at(1)];
  }
  /** Sikap badan di frame `t` menurut rekaman gerak yang sedang berjalan, masih ditahan, atau baru saja habis. null = badannya milik posenya. */
  lastFrame(t: number): TakeFrame | null {
    // Rekaman yang habis tepat di potongan milik gambar sebelumnya.
    const k = this.takes.filter((q) => q.take.from < t && this.cutBefore(t) < q.end - 0.02).pop();
    if (!k) return null;
    // Pose badan yang ditulis sesudahnya sudah memindahkannya.
    if (k.end < t - 0.01 && BODILY.some((b) => Math.abs(this.body.ch[b].at(t) - this.body.ch[b].at(k.end + 0.01)) > 1e-3)) return null;
    return k.take.at(Math.min(t, k.end));
  }
  /** Badannya di frame `t` sedang mengikuti sebuah rekaman gerak. Salah = sudah milik posenya lagi. */
  playing(t: number) { return !!this.performing(t); }
  /** Rekaman yang sedang berlaku di frame `t`, dan bobotnya. */
  private performing(t: number): { w: number; q: TakeFrame; arms: [number, number]; scale: number; limp: number } | null {
    for (let i = this.takes.length - 1; i >= 0; i--) {
      const { take, end, in: a, out: b, limbs } = this.takes[i];
      let { arms } = this.takes[i];
      if (t < take.from || t >= end + b || this.cutBefore(t) > end - 0.02) continue;
      const u = Math.min(1, a > 0 ? (t - take.from) / a : 1, b > 0 ? (end + b - t) / b : 1), w = u * u * (3 - 2 * u), slack = this.takes[i].limp, limp = slack ? 1 - smoothstep(slack.until, slack.until + slack.out, t) : 0;
      if (w < 1 && t < take.from + a) {
        const last = this.takes.slice(0, i).reverse().find((k) => t >= k.take.from && t < k.end && this.cutBefore(t) <= k.take.from);
        if (last) return { w: 1, q: mixFrames(last.take.at(t), take.at(t), w), arms: [lerp(last.arms[0], arms[0], w), lerp(last.arms[1], arms[1], w)], scale: this.home.scale, limp: limp * w };
      }
      // Lengan yang tadinya di pose lain berayun ke rekamannya, tidak meloncat bersama kakinya.
      const slow = typeof limbs === 'number' ? [limbs, limbs] : (limbs ?? [0, 0]);
      if (t < take.from + Math.max(...slow)) {
        const e = slow.map((n) => { const u = n > 0 ? Math.min(1, (t - take.from) / n) : 1; return u * u * (3 - 2 * u); }), last = this.takes.slice(0, i).reverse().find((k) => take.from > k.take.from && take.from <= k.end + 0.01 && this.cutBefore(t) <= k.take.from);
        arms = [lerp(last?.arms[0] ?? 0, arms[0], e[0]), lerp(last?.arms[1] ?? 0, arms[1], e[1])];
      }
      return { w, q: take.at(t), arms, scale: this.home.scale, limp: limp * w };
    }
    return null;
  }
  kick(t: number, k: BodyKey, amp: number, hz = 6, fade = 5) {
    this.body.ch[k].kick(t, amp, hz, fade);
    return this;
  }
  /** Seluruh badan gemetar. */
  tremble(t0: number, t1: number, amp = 1, hz = 12) {
    const b = this.body.ch, s = this.home.seed;
    b.hr.buzz(t0, t1, 2.6 * amp, hz, s); b.hy.buzz(t0, t1, 2.2 * amp, hz * 1.13, s + 1); b.ox.buzz(t0, t1, 0.007 * amp, hz, s + 2);
    b.ly.buzz(t0, t1, 0.03 * amp, hz * 1.2, s + 3); b.ry.buzz(t0, t1, 0.03 * amp, hz * 1.1, s + 4); b.side.buzz(t0, t1, 1.2 * amp, hz * 0.94, s + 5);
    return this;
  }

  /* ───────── menghitung ───────── */

  /** Nilai satu kanal pada frame `t`, sudah termasuk lapisan di atasnya. */
  get(k: BodyKey, t: number) {
    let v = this.body.ch[k].at(t);
    for (const l of this.layers) {
      if (l.key !== k || t < l.t0 || t > l.t1) continue;
      const w = Math.min(1, l.in > 0 ? (t - l.t0) / l.in : 1, l.out > 0 ? (l.t1 - t) / l.out : 1), x = l.fn(t - l.t0, (t - l.t0) / Math.max(1e-6, l.t1 - l.t0));
      v = l.add ? v + x * w : lerp(v, x, w);
    }
    if (!this.elastic) { if (k === 'hip') v = upright(v); else if (k === 'oz') v += MIDFOOT * clamp((this.get('hip', t) - 0.88) / 0.09, 0, 1); }
    return v;
  }
  /** Potongan terakhir sebelum `t`. */
  private cutBefore(t: number) {
    let c = -Infinity;
    for (const q of this.cuts) if (q <= t && q > c) c = q;
    return c;
  }
  /** Lompatan yang sedang berjalan. Lompatan dari shot sebelumnya berhenti di potongannya. */
  private leaps(t: number) {
    return this.hops.filter((h) => t > h.t0 && t < h.t1 && this.cutBefore(t) <= h.t0 + 1e-6);
  }
  private height(t: number) {
    let y = this.get('y', t);
    for (const h of this.leaps(t)) { const u = (t - h.t0) / (h.t1 - h.t0); y += h.h * 4 * u * (1 - u); }
    return y;
  }
  private airborne(t: number) {
    if (this.leaps(t).length) return true;
    return this.body.ch.air.at(t) > 0.5;
  }

  /** Hitung langkah kaki dan benda yang tertinggal (topi) dari frame `from` sampai `to`. Dipanggil sekali setelah akting ditulis. */
  prepare(from: number, to: number) {
    this.turns.clear();
    this.cache.t = NaN;
    this.from = Math.floor(from);
    this.to = Math.ceil(to);
    const n = this.to - this.from + 1, rows = (this.rows = new Float32Array(n * ROW)), SUB = 4, s = this.home.scale;
    const feet = [1, -1].map((side) => ({ side, x: 0, z: 0, yaw: 0, lift: 0, pitch: 0, u: 1, dur: 3, fx: 0, fz: 0, fyaw: 0, down: 99 }));
    const homeOf = (t: number, side: number) => {
      const yaw = this.get('yaw', t) * DEG, st = this.get('stance', t) * s * side, sg = this.get('stag', t) * s * side;
      return { x: this.get('x', t) + Math.cos(yaw) * st + Math.sin(yaw) * sg, z: this.get('z', t) - Math.sin(yaw) * st + Math.cos(yaw) * sg, yaw: yaw + side * 0.12 };
    };
    for (const f of feet) { const h = homeOf(this.from, f.side); f.x = f.fx = h.x; f.z = f.fz = h.z; f.yaw = f.fyaw = h.yaw; }
    let hat = 0, hatV = 0, py = this.pelvisY(this.from), pv = 0, tx = 0, tz = 0, tvx = 0, tvz = 0, bx = this.get('x', this.from), bz = this.get('z', this.from), bvx = 0, bvz = 0;
    this.cuts.sort((a, b) => a - b);
    let next = 0, last = -Infinity;
    this.lands = this.takes.flatMap((k) => k.steps.filter((q) => q.t >= this.from && q.t <= k.end));
    /** Selisih telapak yang sedang berdiri dengan awal rekamannya: hilang selama langkah pertama kaki itu. */
    const gap = [{ x: 0, z: 0, up: false }, { x: 0, z: 0, up: false }], played = takeFrame();
    let playing: Performance | undefined;
    for (let i = 0; i < n; i++) {
      const t = this.from + i;
      for (let k = 0; k < SUB; k++) {
        const a = t - 1 + (k + 1) / SUB, dt = 1 / SUB;
        let fresh = false;
        while (next < this.cuts.length && this.cuts[next] < a) { fresh = this.cuts[next] >= a - dt; last = this.cuts[next++]; }
        // Laju diukur sejak potongan terakhir, bukan dari tempat di shot sebelumnya.
        const back = Math.min(0.5, Math.max(0.05, a - last - 1e-3)), vx = (this.get('x', a) - this.get('x', a - back)) / back, vz = (this.get('z', a) - this.get('z', a - back)) / back, speed = Math.hypot(vx, vz) / s;
        const air = this.airborne(a), cut = fresh || Math.hypot(vx, vz) > 0.75, walk = !this.elastic && speed > 0.012 && speed < 0.09;
        if (cut) { bvx = bvz = tx = tz = tvx = tvz = 0; bx = this.get('x', a); bz = this.get('z', a); py = this.pelvisY(a); pv = hat = hatV = 0; }
        const show = this.takes.length ? this.takes.filter((q) => a >= q.take.from && a <= q.end).pop() : undefined;
        if (show) show.take.at(a, played);
        feet.forEach((f, j) => {
          const h = homeOf(a, f.side), other = feet[1 - j];
          if (show) {
            const x = played.pelvis.x + played.ankle[j].x * s, z = played.pelvis.z + played.ankle[j].z * s, g = gap[j];
            if (show !== playing) { const soon = !cut && show.in > 0; g.x = soon ? f.x - x : 0; g.z = soon ? f.z - z : 0; g.up = false; if (Math.hypot(g.x, g.z) > 0.2) g.x = g.z = 0; }
            if (played.down[j] < 0.5) { g.x *= 1 - dt * 0.35; g.z *= 1 - dt * 0.35; g.up = true; } else if (g.up) g.x = g.z = 0;
            f.x = f.fx = x + g.x; f.z = f.fz = z + g.z; f.yaw = f.fyaw = played.foot[j]; f.u = 1; f.lift = 0; f.pitch = 0; f.down = 99;
            if (j) playing = show;
            return;
          }
          if (!j) playing = undefined;
          if (air || cut) { f.x = f.fx = h.x; f.z = f.fz = h.z; f.yaw = f.fyaw = h.yaw; f.u = 1; f.lift = 0; f.pitch = 0; return; }
          if (f.u < 1) {
            f.u = Math.min(1, f.u + dt / f.dur);
            const lead = f.dur * (1 - f.u) + (walk ? 0.5 * f.dur + BOTH : f.dur * 0.55), gx = h.x + vx * lead, gz = h.z + vz * lead, e = f.u * f.u * (3 - 2 * f.u);
            f.x = lerp(f.fx, gx, e); f.z = lerp(f.fz, gz, e);
            f.yaw = f.fyaw + Math.atan2(Math.sin(h.yaw - f.fyaw), Math.cos(h.yaw - f.fyaw)) * e;
            const run = clamp((speed - 0.05) / 0.14, 0, 1), high = this.get('high', a);
            f.lift = s * (0.055 + 0.15 * run + 0.3 * high) * Math.sin(Math.PI * Math.pow(f.u, 0.82));
            f.pitch = -(18 + 42 * run) * Math.sin(Math.PI * Math.min(1, f.u * 1.25)) * (1 - f.u) + 16 * run * smoothstep(0.7, 1, f.u);
            if (f.u >= 1) { f.lift = 0; f.pitch = 0; f.down = 0; this.lands.push({ t: a, side: SIDES[j] }); }
            return;
          }
          f.pitch = 0;
          f.down += dt;
          const dx = h.x - f.x, dz = h.z - f.z, turn = Math.abs(Math.atan2(Math.sin(h.yaw - f.yaw), Math.cos(h.yaw - f.yaw)));
          // Berjalan: yang melangkah kaki yang tertinggal di belakang, sesudah kedua telapak sempat menapak bersama. Berdiri: yang paling jauh dari tempatnya.
          const behind = (x: number, z: number) => (walk ? Math.max(0, x * vx + z * vz) / (speed * s * s) : Math.hypot(x, z) / s), off = behind(dx, dz);
          const ohx = homeOf(a, other.side), mine = off + turn * 0.16, theirs = behind(ohx.x - other.x, ohx.z - other.z);
          const ready = walk ? other.u >= 1 && other.down >= BOTH : other.u >= 1 || (speed > 0.09 && other.u > 0.8), least = walk ? Math.max(0.075, speed * (0.5 * f.dur + BOTH) * 0.86) : 0.075;
          if (ready && (mine > least || turn > 0.5) && (mine >= theirs * 0.98 || other.u < 1)) { f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; f.u = 0; f.dur = lerp(3.6, 2.7, clamp(speed / 0.16, 0, 1)) * this.stride; }
        });
        // Topi: beban di atas pegas. Kepala turun cepat = topi terlambat turun dan terlontar.
        const y = this.pelvisY(a), v = (y - py) / dt, acc = clamp(v - pv, -0.09, 0.09);
        py = y; pv = v;
        hatV += (-acc * 0.8 - hat * 0.05 - hatV * 0.24) * dt * 4 * 0.5;
        hat += hatV * dt * 2;
        if (hat < 0) { hat = 0; hatV = hatV < 0 ? -hatV * 0.32 : hatV; }
        // Badan dan kepala tertinggal saat melesat dan mengerem.
        const nx = this.get('x', a), nz = this.get('z', a), wx = (nx - bx) / dt, wz = (nz - bz) / dt, ax = clamp(wx - bvx, -0.12, 0.12), az = clamp(wz - bvz, -0.12, 0.12);
        bx = nx; bz = nz; bvx = wx; bvz = wz;
        if (show) {
          // Rekaman geraknya sudah berisi condong dan remnya sendiri: sisa ayunan dari gerak sebelumnya mereda dalam beberapa frame.
          const rest = Math.exp(-dt * 0.7);
          tx *= rest; tz *= rest; tvx = tvz = 0;
        } else {
          tvx += (-ax * 5.2 - tx * 0.12 - tvx * 0.34) * dt; tx += tvx * dt * 2.2;
          tvz += (-az * 5.2 - tz * 0.12 - tvz * 0.34) * dt; tz += tvz * dt * 2.2;
        }
      }
      const o = i * ROW;
      feet.forEach((f, j) => rows.set([f.x, f.z, f.yaw, f.lift, f.pitch], o + j * FOOT));
      rows.set([hat, clamp(tx, -0.5, 0.5), clamp(tz, -0.5, 0.5), Math.max(feet[0].lift, feet[1].lift)], o + FOOT * 2);
    }
    // Kedipan sendiri di sela-sela, tidak tepat saat wajah berubah.
    const busy = this.face.ch.browYL;
    let t = this.from + 20 + (this.home.seed * 13) % 30;
    while (t < this.to) {
      // Orang sungguhan tidak pernah terpejam tepat di potongan gambar: mata tertutup di frame pertama terbaca sebagai memejamkan mata.
      if (Math.abs(busy.goal(t) - busy.goal(t - 8)) < 0.01 && !this.blinks.some(([b]) => Math.abs(b - t) < 14) && (this.elastic || !this.cuts.some((c) => c > t - 12 && c < t + 14))) this.blinks.push([t, 3]);
      t += 38 + ((t * 7 + this.home.seed * 31) % 44);
    }
    return this;
  }
  /** Tiap kali sepatunya menapak antara `from` dan `to`, untuk bunyi langkah. Ada setelah `prepare`. */
  footfalls(from: number, to: number) { return this.lands.filter(({ t }) => t >= from && t <= to); }
  private pelvisY(t: number) {
    return this.height(t) + (this.get('hip', t) * LEG + this.get('sq', t) * 0.5) * this.home.scale * Math.cos(this.get('lean', t) * DEG);
  }

  /** Tengah kepala di ruang set, dihitung dari pose saja (tidak memanggil tatapan, jadi dua tokoh boleh saling pandang). */
  headAt(t: number, dy = 0) {
    const s = this.home.scale, yaw = this.get('yaw', t) * DEG, sn = Math.sin(yaw), cs = Math.cos(yaw), lean = this.get('lean', t) * DEG, roll = this.get('roll', t) * DEG;
    const spin = this.elastic ? 0 : this.get('spin', t), tumble = this.elastic ? 0 : this.get('tumble', t), k = this.takes.length ? this.performing(t) : null;
    /** Selagi rekaman gerak berlaku, letaknya menyatu dengan kepala di rekaman itu. */
    const joined = (p: T.Vector3) => {
      if (!k || k.w <= 0) return p;
      const q = k.q.torso.clone().multiply(new T.Quaternion().setFromAxisAngle(X, this.get('bend', t) * DEG));
      return p.lerp(new T.Vector3(0, s * (DIM.torsoLen + this.get('neck', t)), 0).applyQuaternion(q).add(k.q.pelvis).add(new T.Vector3(0, s * DIM.headR * 1.1 + dy, 0)), k.w);
    };
    if (spin || tumble) {
      // Berbaring atau berguling: badannya berputar di pinggul.
      const q = this.bodyTurn(t), at = new T.Vector3(this.get('x', t) + (sn * this.get('oz', t) + cs * this.get('ox', t)) * s, this.height(t) + s * (DIM.ankleH + LEG * this.get('hip', t)) + dy, this.get('z', t) + (cs * this.get('oz', t) - sn * this.get('ox', t)) * s);
      return joined(at.add(new T.Vector3(0, s * (DIM.torsoLen + DIM.headR * 1.1 + this.get('neck', t)), 0).applyAxisAngle(X, this.get('bend', t) * DEG).applyQuaternion(q)));
    }
    const hip = s * (DIM.ankleH + LEG * this.get('hip', t)), up = s * (DIM.torsoLen + DIM.headR * 1.1 + this.get('neck', t)), b = lean + this.get('bend', t) * DEG;
    const fwd = this.get('oz', t) * s + Math.sin(lean) * hip + Math.sin(b) * up, left = this.get('ox', t) * s + Math.sin(roll) * hip + Math.sin(roll + this.get('side', t) * DEG) * up;
    return joined(new T.Vector3(this.get('x', t) + sn * fwd + cs * left, this.height(t) + hip * Math.cos(lean) + up * Math.cos(b) + dy, this.get('z', t) + cs * fwd - sn * left));
  }

  /** Arah badan di ruang set: hadapnya, lalu berguling, salto, dan berputar di pinggul. */
  private bodyTurn(t: number) {
    const q = new T.Quaternion().setFromAxisAngle(Y, this.get('yaw', t) * DEG), r = new T.Quaternion();
    return q.multiply(r.setFromAxisAngle(Z, this.get('tumble', t) * DEG)).multiply(r.setFromAxisAngle(X, this.get('spin', t) * DEG)).multiply(r.setFromAxisAngle(Y, this.get('turn', t) * DEG));
  }

  private cache = { t: NaN };
  private busy = NaN;
  /** Bungkuk yang berasal dari rekaman geraknya, derajat. */
  private stoop = 0;
  /** Titik badan di dunia seperti yang tergambar (skala dihitung), untuk ditempeli benda atau tangan tokoh lain. */
  part(name: 'L' | 'R' | 'Ltip' | 'Rtip' | 'Lwrist' | 'Rwrist' | 'Lelbow' | 'Relbow' | 'LF' | 'RF' | 'head' | 'pelvis' | 'chest' | 'crown', t: number, off?: V3): T.Vector3 {
    if (rough && !this.ghost) return this.shade.part(name, t, off);
    // Frame lain diminta selagi frame ini masih dihitung: badan bayangan yang menjawab, supaya hitungan yang sedang berjalan tidak tertimpa.
    if (!this.ghost && !this.elastic && !Number.isNaN(this.busy) && this.busy !== t) { rough++; try { return this.shade.part(name, t, off); } finally { rough--; } }
    // Dipanggil dari pin tangan sendiri selagi menghitung: badan dan kepala frame ini sudah siap, pakai itu.
    if (this.cache.t !== t && this.busy !== t) { this.sample(t); this.cache.t = t; }
    const w = this.wp, s = this.home.scale, p = w.pelvis;
    if (name === 'Lelbow' || name === 'Relbow') return w.elbow[name === 'Lelbow' ? 0 : 1].clone().sub(p).multiplyScalar(s).add(p);
    if (name[0] === 'L' && name !== 'LF' || name[0] === 'R' && name !== 'RF') {
      const i = name[0] === 'L' ? 0 : 1, at = w.hand[i].clone(), q = this.handQ[i], bare = this.elastic || name.endsWith('wrist');
      if (!bare) at.add(this.touch(i, name.length > 1 ? 'pinch' : 'palm', t, new T.Vector3()).applyQuaternion(q));
      if (off) at.add(new T.Vector3(...off).applyQuaternion(this.elastic ? w.torsoQ : q));
      return at.sub(p).multiplyScalar(s).add(p);
    }
    const src = name === 'LF' ? w.ankle[0] : name === 'RF' ? w.ankle[1] : name === 'pelvis' ? p : name === 'chest' ? w.neckBase : w.headC;
    const out = src.clone();
    if (name === 'crown') out.addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(w.headQ), DIM.headR * 0.95);
    if (off) out.add(new T.Vector3(...off).applyQuaternion(name === 'head' || name === 'crown' ? w.headQ : w.torsoQ));
    return out.sub(p).multiplyScalar(s).add(p);
  }

  /** Putaran dada atau kepala di dunia pada frame `t`. */
  facing(what: 'chest' | 'head', t: number): T.Quaternion {
    if (rough && !this.ghost) return this.shade.facing(what, t);
    this.part('pelvis', t);
    return (what === 'head' ? this.wp.headQ : this.wp.torsoQ).clone();
  }
  /** Titik sentuh aktual setelah IK, di dunia. */
  contact(side: 'L' | 'R', t: number, by: Touch) {
    const i = side === 'L' ? 0 : 1;
    const wrist = this.part(`${side}wrist`, t);

    if (this.elastic) return wrist;

    return wrist.add(
      this.touch(i, by, t, new T.Vector3())
        .applyQuaternion(this.handQ[i])
        .multiplyScalar(this.home.scale)
    );
  }

  /** Letak dan putaran benda yang dipegang tangan ini, di dunia. `pinch` = di antara jempol dan telunjuk. `off` dan `turn` di ruang tangan. */
  held(side: 'L' | 'R', t: number, by: Touch = 'palm', off: V3 = [0, 0, 0], turn?: T.Quaternion): { p: T.Vector3; q: T.Quaternion } {
    if (rough && !this.ghost) return this.shade.held(side, t, by, off, turn);
    const p = this.part(by === 'pinch' ? `${side}tip` : by === 'wrist' ? `${side}wrist` : side, t, off), q = this.handQ[side === 'L' ? 0 : 1].clone();
    return { p, q: turn ? q.multiply(turn) : q };
  }
  /**
   * Benda pipih (koin, kartu, surat) yang dicubit di tepi bawahnya: tengahnya `out` meter di atas cubitan. Mukanya (+z) menghadap sisi
   * jempol, atau sisi telunjuk bila `back`. `turn` = berputar di bidangnya, derajat.
   */
  pinched(side: 'L' | 'R', t: number, out: number, o: { back?: boolean; turn?: number } = {}): { p: T.Vector3; q: T.Quaternion } {
    if (rough && !this.ghost) return this.shade.pinched(side, t, out, o);
    const i = side === 'L' ? 0 : 1, p = this.part(`${side}tip`, t), q = this.handQ[i], tips = fingertips(i ? -1 : 1, this.fingers(i, t));
    const n = tips.thumb.clone().sub(tips.index).normalize().multiplyScalar(o.back ? -1 : 1), up = new T.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
    if (o.turn) up.applyAxisAngle(n, o.turn * DEG);
    const turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, n), up, n)), centre = new T.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
    return { p: p.addScaledVector(centre.applyQuaternion(q), out * this.home.scale), q: q.clone().multiply(turn) };
  }
  /** Titik sentuh tangan di ruang tangan: tengah telapak, atau di antara ujung jempol dan telunjuk. */
  private touch(i: 0 | 1, by: Touch, t: number, out: T.Vector3) {
    if (by === 'wrist') return out.set(0, 0, 0);
    if (by === 'palm') return out.copy(GRASP);
    const tips = fingertips(i ? -1 : 1, this.fingers(i, t));
    return out.copy(by === 'index' ? tips.index : by === 'little' ? tips.little : tips.mid);
  }
  private fingers(i: 0 | 1, t: number) {
    const after = Math.min(t, this.cutBefore(t) + 1e-3), when = Math.max(t - 0.4, after), o = {} as Record<HandKey, number>;
    for (const k of Object.keys(HAND_CALM) as HandKey[]) o[k] = this.hands[i].ch[k].at(when);
    return o as HandPose & Record<HandKey, number>;
  }

  /** Ruas badan di ruang set, untuk diperiksa terhadap benda padat: badan, kepala, lengan, telapak, tungkai, kaki. */
  bones(t: number): Bone[] {
    if (rough && !this.ghost) return this.shade.bones(t);
    this.part('pelvis', t);
    const w = this.wp, s = this.home.scale, m = this.space?.(t), inv = m ? m.clone().invert() : null, p = (q: T.Vector3) => { const o = q.clone().sub(w.pelvis).multiplyScalar(s).add(w.pelvis); return inv ? o.applyMatrix4(inv) : o; };
    const palm = (i: 0 | 1) => w.hand[i].clone().add(new T.Vector3(0, -0.008, 0.075).applyQuaternion(this.handQ[i])), both = [0, 1] as const, nm = ['kiri', 'kanan'];
    return [
      ['badan', p(w.pelvis), p(w.neckBase), 0.112 * s], ['kepala', p(w.headC), p(w.headC), 0.184 * s],
      ...both.flatMap((i): Bone[] => [[`lengan atas ${nm[i]}`, p(w.shoulder[i]), p(w.elbow[i]), 0.036 * s], [`lengan bawah ${nm[i]}`, p(w.elbow[i]), p(w.hand[i]), 0.03 * s], [`tangan ${nm[i]}`, p(w.hand[i]), p(palm(i)), 0.022 * s], [`paha ${nm[i]}`, p(w.hip[i]), p(w.knee[i]), 0.042 * s], [`betis ${nm[i]}`, p(w.knee[i]), p(w.ankle[i]), 0.036 * s], [`kaki ${nm[i]}`, p(w.ankle[i]), p(w.toe[i]), 0.026 * s]]),
    ];
  }
  /** Tangan (0 kiri, 1 kanan) sedang menempel ke sesuatu. */
  holding(i: 0 | 1, t: number) { return this.pins.some((p) => p.limb === SIDES[i] && this.hold(p, t) > 0.05); }

  /** Titik di ruang set → dunia. */
  world(v: T.Vector3, t: number) {
    return this.space ? v.applyMatrix4(this.space(t)) : v;
  }

  private row(t: number, k: number) {
    const rows = this.rows;
    if (!rows) return 0;
    const f = clamp(t - this.from, 0, this.to - this.from), i = Math.floor(f), j = Math.min(i + 1, this.to - this.from), u = f - i;
    return u ? lerp(rows[i * ROW + k], rows[j * ROW + k], u) : rows[i * ROW + k];
  }

  /** Pose dan wajah pada frame `t`. */
  sample(t: number): WorldPose {
    const outer = inside[inside.length - 1], kept = outer && !outer.elastic ? SCRATCH.map((q) => q.clone()) : null;
    this.bent = this.steady && !rough && this.rows ? this.settled(t) : null;
    inside.push(this);
    try { return this.solve(t); } finally {
      inside.pop();
      if (kept) SCRATCH.forEach((q, i) => q.copy(kept[i] as never));
    }
  }
  /** Sisi siku (kiri, kanan) yang dipaksakan karena sikunya sedang berpindah sisi. */
  private bent: [Bow | undefined, Bow | undefined] | null = null;
  /** Arah lengan (bahu ke pergelangan) dan sisi sikunya pada hitungan terakhir, di ruang badannya. */
  private readonly bow: Bow[] = [0, 1].map(() => ({ axis: new T.Vector3(0, -1, 0), side: new T.Vector3(0, 0, -1) }));
  /** Putaran siku mentah per frame bulat, dihitung sekali. */
  private readonly turns = new Map<number, { bow: Bow[] }>();
  private readonly ghost: boolean = false;
  private twin?: Human;
  /** Badan bayangan: akting yang sama, hasil hitungannya sendiri. */
  private get shade(): Human {
    return (this.twin ??= Object.assign(Object.create(this) as Human, { wp: createWorldPose(), handQ: [new T.Quaternion(), new T.Quaternion()], slip: [0, 0], bow: [0, 1].map(() => ({ axis: new T.Vector3(0, -1, 0), side: new T.Vector3(0, 0, -1) })), sight: { on: false, miss: 0 }, squash: { ...this.squash }, params: { ...this.params }, cache: { t: NaN }, busy: NaN, around: undefined, bent: null, ghost: true }));
  }
  private turnAt(n: number) {
    let q = this.turns.get(n);
    if (!q) {
      rough++;
      try { const s = this.shade; s.sample(clamp(n, this.from, this.to)); q = { bow: s.bow.map((k) => ({ axis: k.axis.clone(), side: k.side.clone() })) }; } finally { rough--; }
      this.turns.set(n, q);
    }
    return q;
  }
  /**
   * Sejauh apa siku mentahnya berputar mengelilingi lengannya di antara dua frame bulat, radian. Diukur dari sikunya sendiri, jadi
   * juga terbaca kalau yang berbalik arah acuannya: tangan yang lewat dari depan ke belakang punggung.
   */
  private flip(n: number, i: 0 | 1) {
    const a = this.turnAt(n).bow[i], b = this.turnAt(n + 1).bow[i], was = a.side.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(a.axis, b.axis));
    return Math.atan2(new T.Vector3().crossVectors(was, b.side).dot(b.axis), was.dot(b.side));
  }
  /**
   * Jalan lengan yang bebas kadang berpindah sisi: di satu frame siku paling dekat ada di bawah, di frame berikutnya di samping. Di
   * sekitar perpindahan itu sikunya dibuat berputar halus. Jauh dari situ hasilnya persis hitungan mentahnya.
   */
  private settled(t: number): [Bow | undefined, Bow | undefined] | null {
    const out: [Bow | undefined, Bow | undefined] = [undefined, undefined], low = Math.floor(t), high = Math.ceil(t);
    for (const i of [0, 1] as const) {
      let sum = 0;
      for (let n = low - SPAN; n < high + SPAN; n++) {
        if (this.cuts.some((c) => c > n && c <= n + 1)) { if (n + 0.5 < t) { sum = 0; continue; } break; }
        const u = (t - n - 0.5) / SPAN, d = Math.abs(u) < 1 ? this.flip(n, i) : 0;
        if (Math.abs(d) > JUMP) sum += d * (smoothstep(-1, 1, u) - (u > 0 ? 1 : 0));
      }
      if (!sum) continue;
      // Sisi siku mentah di frame bulat terdekat, diputar mengelilingi lengannya.
      const u = t - low, d = high > low ? this.flip(low, i) : 0, step = Math.abs(d) > JUMP, near = this.turnAt(step && u >= 0.5 ? high : low).bow[i];
      out[i] = { axis: near.axis.clone(), side: near.side.clone().applyAxisAngle(near.axis, sum + (step ? 0 : d * u)) };
    }
    return out[0] === undefined && out[1] === undefined ? null : out;
  }
  private solve(t: number): WorldPose {
    const after = Math.min(t, this.cutBefore(t) + 1e-3), g = (k: BodyKey, late = 0) => this.get(k, Math.max(t - late, after)), s = this.home.scale, wp = this.wp;
    const life = g('life'), seed = this.home.seed;
    // Badan karet kartun bernapas dengan seluruh badannya. Orang sungguhan: badannya diam, hanya dadanya yang mengembang (`breath`).
    const breath = this.elastic ? Math.sin((t / 24) * 2.1 + seed * 2.3) * life : 0, calm = this.elastic ? 1 : 0.5;
    const wob = (n: number, hz = 0.5) => smoothNoise((t / 24) * hz * 2 * (this.elastic ? 1 : 0.6), seed * 17 + n) * life * calm;
    const yaw = g('yaw') * DEG, sn = Math.sin(yaw), cs = Math.cos(yaw), lean = g('lean'), roll = g('roll');
    const lagX = this.row(t, FOOT * 2 + 1), lagZ = this.row(t, FOOT * 2 + 2), held = 1 - Math.min(1, Math.max(0, g('air')) + Math.min(1, Math.abs(g('spin')) / 40)), lagF = (lagX * sn + lagZ * cs) * held, lagL = (lagX * cs - lagZ * sn) * held;
    const base = this.height(t), hipH = s * (DIM.ankleH + LEG * g('hip')), bob = 0.32 * this.row(t, FOOT * 2 + 3);
    const ox = g('ox') * s + wob(1, 0.3) * 0.006, oz = g('oz') * s + Math.sin(lean * DEG) * hipH, side = -Math.sin(roll * DEG) * hipH * -1;
    const air = clamp(g('air'), 0, 1), k = this.takes.length ? this.performing(t) : null;

    // Pinggul dan arah badan.
    qYaw.setFromAxisAngle(Y, yaw);
    qBody.copy(qYaw);
    const turn = g('turn'), spin = g('spin'), tumble = g('tumble');
    if (tumble) qBody.multiply(qa.setFromAxisAngle(Z, tumble * DEG));
    if (spin) qBody.multiply(qa.setFromAxisAngle(X, spin * DEG));
    if (turn) qBody.multiply(qa.setFromAxisAngle(Y, turn * DEG));
    wp.pelvis.set(g('x') + cs * (ox + side) + sn * oz, base + hipH * Math.cos(lean * DEG) * Math.cos(roll * DEG) + bob, g('z') - sn * (ox + side) + cs * oz);
    const bend = lean + g('bend', 0.4) + breath * 0.9 + lagF * 34, tilt = roll + g('side', 0.4) + lagL * 30 + wob(2) * 0.8;
    const stepTwist = (clamp((this.row(t, 0) - this.row(t, FOOT)) * sn + (this.row(t, 1) - this.row(t, FOOT + 1)) * cs, -0.5, 0.5) / s) * (k ? 1 - k.w : 1);
    qChest.copy(qBody).multiply(qa.setFromAxisAngle(X, bend * DEG)).multiply(qa.setFromAxisAngle(Z, -tilt * DEG)).multiply(qa.setFromAxisAngle(Y, (g('twist', 0.3) - stepTwist * 26 * g('swing')) * DEG));
    let nodY = 0, nodP = 0, stoop = 0;
    if (k) {
      // Rekaman gerak: badannya dari situ, sikap yang ditulis di posenya ditambahkan di atasnya.
      wp.pelvis.lerp(va.copy(k.q.pelvis), k.w);
      qa.copy(k.q.torso).multiply(qb.setFromAxisAngle(X, (lean + g('bend', 0.4) + breath * 0.9) * DEG)).multiply(qb.setFromAxisAngle(Z, -(roll + g('side', 0.4)) * DEG)).multiply(qb.setFromAxisAngle(Y, g('twist', 0.3) * DEG));
      qChest.slerp(qa, k.w);
      eul.setFromQuaternion(qa.copy(qYaw).invert().multiply(k.q.head), 'YXZ'); nodY = (eul.y / DEG) * k.w; nodP = (-eul.x / DEG) * k.w;
      eul.setFromQuaternion(qa.copy(qYaw).invert().multiply(k.q.torso), 'YXZ'); stoop = (eul.x / DEG) * k.w;
    }
    this.stoop = stoop;
    wp.torsoQ.copy(qChest);

    // Kepala: arah pandang dulu, badan menyusul.
    let hy = g('hy', 0.8) + wob(3, 0.7) * 1.6 + nodY, hp = g('hp', 0.9) + breath * 0.8 + wob(4, 0.6) * 1.2 + nodP;
    const hr = g('hr', 1) + wob(5, 0.5) * 1.3 + lagL * 40;
    hp -= bend * 0.2 + lagF * 46;
    const word = this.mouth(t);
    if (word) { hp += 5.5 * word.nod * (word.open - 0.3); hy += 1.6 * word.nod * Math.sin(t * 0.37 + seed); }
    const eye = this.elastic ? { ...this.eyes(t, yaw, hy, hp), spine: 0 } : this.sightline(t, yaw + turn * DEG, hy, hp);
    hy += eye.turnY; hp += eye.turnP;
    let tiltHead = hr;
    if (!this.elastic) {
      if (eye.spine) { qChest.multiply(qa.setFromAxisAngle(Y, eye.spine * DEG)); wp.torsoQ.copy(qChest); }
      tiltHead = clamp(hr, -JOINT.headRoll, JOINT.headRoll);
    }
    wp.headQ.copy(qBody).multiply(qb.setFromEuler(eul.set(-hp * DEG, hy * DEG, -tiltHead * DEG, 'YXZ')));
    // Badan yang lemas: kepalanya terkulai mengikuti ragdollnya. Dagu ke dada (`hp` minus) tetap bisa ditulis di atasnya.
    if (k && k.limp > 0) wp.headQ.slerp(qa.copy(k.q.head).multiply(qb.setFromEuler(eul.set((g('bend', 0.4) - g('hp', 0.9)) * DEG, g('hy', 0.8) * DEG, 0, 'YXZ'))), k.limp);
    // Kepalanya milik rekaman, matanya tetap mencari sasarannya sendiri.
    if (k && k.limp > 0.5 && !this.elastic) {
      let last = -1;
      this.gazes.forEach((q, i) => { if (q.t <= t && (last < 0 || q.t >= this.gazes[last].t)) last = i; });
      const q = this.gazes[last];
      if (q?.to) {
        const to = Array.isArray(q.to) ? new T.Vector3(...q.to) : q.to(t).clone();
        to.sub(this.headAt(t)).applyQuaternion(qa.copy(wp.headQ).invert());
        const u = reach('soft', (t - q.t) / q.d), x = Math.atan2(to.x, to.z) / DEG, y = Math.atan2(to.y, Math.hypot(to.x, to.z)) / DEG;
        eye.x = lerp(eye.x, clamp(x, -JOINT.eyeYawMax, JOINT.eyeYawMax) / 42, u); eye.y = lerp(eye.y, clamp(y, -JOINT.eyePitchMax, JOINT.eyePitchMax) / 32, u);
      }
    }

    // Ruang yang bergerak (gerobak) dipasang sekarang, sesudah itu semua di ruang dunia.
    const m = this.space?.(t);
    if (m) {
      m.decompose(va, qSpace, one);
      wp.pelvis.applyMatrix4(m);
      wp.torsoQ.premultiply(qSpace); wp.headQ.premultiply(qSpace);
    } else qSpace.identity();
    const bodyQ = qBody.premultiply(qSpace), chestQ = qChest.premultiply(qSpace), pelvis = wp.pelvis;
    const own = this.elastic ? this.home.y : this.floorAt(t);
    this.squash.floor = m ? vb.set(g('x'), own, g('z')).applyMatrix4(m).y : own;
    const back = m && this.surface ? mInv.copy(m).invert() : null, on = this.floorAt(t);
    /** Tinggi sendi di atas permukaan di bawahnya, setelah diangkat bila kurang dari `gap`. */
    const above = (p: T.Vector3, gap: number) => {
      vs.copy(p).sub(pelvis).multiplyScalar(s).add(pelvis);
      if (back) vs.applyMatrix4(back);
      const h = vs.y - this.surface!(vs.x, vs.z, on);
      if (h >= gap - 1e-4) return h;
      vs.y += gap - h;
      if (m) vs.applyMatrix4(m);
      p.copy(vs).sub(pelvis).multiplyScalar(1 / s).add(pelvis);
      return gap;
    };
    wp.groundY = this.squash.floor;

    const spine = new T.Vector3(0, 1, 0).applyQuaternion(chestQ);
    wp.neckBase.copy(pelvis).addScaledVector(spine, DIM.torsoLen);
    wp.headC.copy(wp.neckBase).addScaledVector(spine, DIM.neck + g('neck', 0.6)).addScaledVector(vb.set(0, 1, 0).applyQuaternion(wp.headQ), DIM.headR);
    this.busy = t;
    const played = k, side3 = played ? new T.Vector3(1, 0, 0).applyQuaternion(chestQ).lerp(played.q.axis.clone().applyQuaternion(qSpace), played.w).normalize() : undefined;
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, k = i ? 'r' : 'l', o = i * FOOT;
      // ── Tungkai ──
      const hipJ = side3 ? pelvis.clone().addScaledVector(side3, sd * DIM.hipHalf) : va.set(sd * DIM.hipHalf, 0, 0).applyQuaternion(chestQ).add(pelvis).clone();
      const fyaw = this.row(t, o + 2), tip = g('tip'), pitch = this.row(t, o + 4) - tip, ground = goal;
      ground.set(this.row(t, o), base * (air > 0 ? 1 : 0) + (air > 0 ? 0 : this.floorAt(t)) + s * DIM.ankleH + this.row(t, o + 3) + s * DIM.footLen * Math.sin(tip * DEG), this.row(t, o + 1));
      if (tip) { ground.x += Math.sin(fyaw) * s * DIM.footLen * (1 - Math.cos(tip * DEG)); ground.z += Math.cos(fyaw) * s * DIM.footLen * (1 - Math.cos(tip * DEG)); }
      const toe = vb.set(Math.sin(fyaw) * Math.cos(pitch * DEG), Math.sin(pitch * DEG), Math.cos(fyaw) * Math.cos(pitch * DEG)).clone();
      if (played) {
        // Letaknya di lantai sudah dari rekaman (lihat prepare), tingginya, arah jarinya, dan lututnya menyusul di sini.
        const q = played.q, i2 = i as 0 | 1;
        ground.y = lerp(ground.y, q.pelvis.y + q.ankle[i2].y * s, played.w);
        toe.lerp(q.toe[i2], played.w).normalize();
      }
      if (m) { ground.applyMatrix4(m); toe.applyQuaternion(qSpace); }
      ground.sub(pelvis).multiplyScalar(1 / s).add(pelvis);
      const free = clamp(Math.max(g(`${k}w` as BodyKey), air, this.airborne(t) ? 1 : 0), 0, 1);
      pole.set(Math.sin(fyaw), 0, Math.cos(fyaw)).applyQuaternion(qSpace).addScaledVector(va.set(sd, 0, 0).applyQuaternion(bodyQ), 0.16 + 0.8 * clamp(0.9 - g('hip'), 0, 0.5));
      if (played) {
        const q = played.q, i2 = i as 0 | 1, way = q.knee[i2].clone().addScaledVector(q.ankle[i2], -0.5).addScaledVector(q.axis, -0.5 * sd * DIM.hipHalf).applyQuaternion(qSpace);
        pole.normalize().multiplyScalar(0.02 + 0.98 * (1 - played.w)).addScaledVector(way, played.w * (played.w > 0.99 ? 1 : 1 / Math.max(0.05, way.length())));
      }
      if (free > 0) {
        // Letak kaki bebas hanya dipakai kalau memang ditulis. Lompat biasa = kaki menjuntai sedikit menekuk.
        const own = clamp(Math.max(g(`${k}w` as BodyKey), air), 0, 1), f = va.set(lerp(0.09, g(`${k}fx` as BodyKey), own), lerp(-0.9, g(`${k}fy` as BodyKey), own), lerp(i ? -0.16 : 0.1, g(`${k}fz` as BodyKey), own)), r = lerp(0.91, g(`${k}fr` as BodyKey), own), len = f.length() || 1;
        f.z += 0.3 * Math.max(0, 1 - len / Math.max(0.05, r));
        f.normalize().multiplyScalar(r * LEG);
        f.x *= sd;
        // Lutut menekuk ke depan paha: kaki menggantung = ke depan, kaki terangkat ke depan = ke atas.
        const knee = this.elastic ? new T.Vector3(sd * 0.22, 0.1, 1) : new T.Vector3(sd * 0.22, f.z / (r * LEG), Math.max(0.05, -f.y / (r * LEG)));
        f.applyQuaternion(bodyQ).add(hipJ);
        const down = g(`${k}ft` as BodyKey) * DEG, tdir = new T.Vector3(sd * 0.12, Math.sin(down), Math.cos(down)).applyQuaternion(bodyQ).normalize();
        ground.lerp(f, free);
        toe.lerp(tdir, free).normalize();
        pole.lerp(knee.applyQuaternion(bodyQ), free);
      }
      if (this.surface) {
        const least = (0.012 - above(ground, s * DIM.ankleH) / s) / DIM.footLen;
        if (toe.y < least) { const flat = Math.hypot(toe.x, toe.z) || 1, wide = Math.sqrt(Math.max(0, 1 - least * least)) / flat; toe.set(toe.x * wide, least, toe.z * wide); }
      }
      let legStretch = 1.02;
      for (const p of this.pins) {
        if (p.limb !== (i ? 'RF' : 'LF')) continue;
        const w = this.hold(p, t);
        if (w <= 0) continue;
        this.pinned(p, t, vb, m, pelvis, s);
        ground.lerp(vb, w); legStretch = Math.max(legStretch, p.stretch);
        if (p.pitch !== undefined) { const a = (typeof p.pitch === 'number' ? p.pitch : p.pitch(t)) * DEG; toe.lerp(new T.Vector3(0, Math.sin(a), Math.cos(a)).applyQuaternion(bodyQ), w).normalize(); }
      }
      limb(hipJ, ground, DIM.thigh, DIM.shin, pole, legStretch, wp.knee[i], wp.ankle[i]);
      wp.toe[i].copy(wp.ankle[i]).addScaledVector(toe, DIM.footLen);

      // ── Lengan ──
      const shoulder = va.set(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(chestQ).add(pelvis).clone(), late = 0.7;
      const h = new T.Vector3(g(`${k}x` as BodyKey, late), g(`${k}y` as BodyKey, late), g(`${k}z` as BodyKey, late)), r = g(`${k}r` as BodyKey, late), len = h.length();
      // Lewat dekat bahu di tengah ayunan: belokkan ke depan luar supaya jalurnya melengkung, bukan menembus badan.
      const pinch = Math.max(0, 1 - len / Math.max(0.05, r));
      h.x += 0.55 * pinch; h.z += 0.75 * pinch;
      h.normalize().multiplyScalar(r);
      h.z -= sd * stepTwist * 0.75 * g('swing') * (played ? 1 - played.w : 1);
      h.y += breath * 0.008 + wob(6 + i, 0.6) * 0.012 - lagF * 0.1;
      h.x += Math.abs(lagF) * 0.2 + Math.max(0, lagL * sd) * 0.4;
      elbowSide(h, pole);
      pole.x *= sd;
      const axis = vb.set(h.x * sd, h.y, h.z).normalize(), swivel = g(`${k}e` as BodyKey, late);
      if (swivel) pole.applyQuaternion(qa.setFromAxisAngle(axis, swivel * sd * DEG));
      pole.applyQuaternion(chestQ);
      h.x *= sd;
      const hand = h.multiplyScalar(ARM).applyQuaternion(chestQ).add(shoulder), with_ = played ? played.w * played.arms[i as 0 | 1] : 0;
      if (with_ > 0) {
        // Ayunan lengan rekamannya: telapaknya sedikit di luar bola tangan yang direkam.
        const q = played!.q, e = q.elbow[i as 0 | 1].clone().applyQuaternion(qSpace), a = q.hand[i as 0 | 1].clone().applyQuaternion(qSpace), to = a.clone().sub(e).normalize().multiplyScalar(0.31).add(e).add(pelvis), root = shoulder.clone().sub(pelvis);
        pole.normalize().lerp(e.sub(root.add(a).multiplyScalar(0.5)).normalize(), with_).normalize();
        arcHand(hand, to, with_, shoulder, chestQ, sd);
      }
      if (this.surface) above(hand, s * 0.05);
      if (!this.elastic) { this.arm(t, i as 0 | 1, shoulder, hand, pole.clone(), swivel, m); continue; }
      let stretch = Math.max(1, r);
      for (const p of this.pins) {
        if (p.limb !== (i ? 'R' : 'L')) continue;
        const w = this.hold(p, t);
        if (w <= 0) continue;
        this.pinned(p, t, vb, m, pelvis, s);
        hand.lerp(vb, w); stretch = lerp(stretch, Math.max(stretch, p.stretch), w);
      }
      limb(shoulder, hand, DIM.upperArm, DIM.foreArm, pole, stretch, wp.elbow[i], wp.hand[i]);
      this.squash[i ? 'armR' : 'armL'] = Math.max(1, wp.hand[i].distanceTo(shoulder) / ARM);
    }
    this.busy = NaN;
    rebuildDerivedJoints(wp, side3);
    const neck = g('neck', 0.6);
    this.squash.neck = neck;
    if (neck) wp.headC.addScaledVector(vb.set(0, 1, 0).applyQuaternion(chestQ), neck);
    this.squash.body = g('sq'); this.squash.head = g('hsq', 0.4) - clamp(lagF * 0.2, -0.08, 0.08);
    this.squash.hat = this.row(t, FOOT * 2) + g('hat'); this.squash.hatX = -lagF * 30; this.squash.hatT = g('hatT'); this.squash.hatZ = lagL * 30;
    this.recordedPose?.(t, wp, this.handQ);
    this.mood(t, eye.x, eye.y);
    return wp;
  }
  private floorAt(t: number) {
    // Lantai = `y` tanpa lompatan.
    return this.get('y', t);
  }
  private hold(p: Pin, t: number) {
    if (t < p.t0 || t > p.t1) return 0;
    // Pegangan dari gambar sebelumnya tidak ikut menyeberang potongannya.
    if (!this.elastic) { const c = this.cutBefore(t); if (p.t0 < c - 1e-3 && p.t1 < c + 1) return 0; }
    const a = p.in > 0 ? reach(this.elastic ? 'snap' : 'soft', (t - p.t0) / p.in) : 1, b = p.out > 0 ? clamp((p.t1 - t) / p.out, 0, 1) : 1;
    return Math.min(a, b * b * (3 - 2 * b));
  }
  private pinned(p: Pin, t: number, out: T.Vector3, m: T.Matrix4 | undefined, pelvis: T.Vector3, s: number) {
    out.copy(p.at(t));
    if (p.space === 'set' && m) out.applyMatrix4(m);
    return out.sub(pelvis).multiplyScalar(1 / s).add(pelvis);
  }

  /** Sejauh apa tangan yang menempel meleset dari pegangannya, meter (kiri, kanan). 0 kalau tidak menempel. */
  readonly slip: [number, number] = [0, 0];
  /**
   * Lengan sungguhan: tidak memanjang, sikunya punya batas, dan selalu lewat di luar kepala, badan, serta benda padat.
   * `want` = letak telapak yang diminta posenya. Yang menempel ke benda adalah telapak atau ujung jarinya, bukan pergelangan.
   */
  private arm(t: number, i: 0 | 1, shoulder: T.Vector3, want: T.Vector3, pole: T.Vector3, swivel: number, m?: T.Matrix4) {
    const { wp } = this, s = this.home.scale, sd = i ? -1 : 1, pelvis = wp.pelvis, bend = this.fingers(i, t), touch = this.touch(i, 'palm', t, new T.Vector3());
    let held = 0, by: Touch = 'palm', along: T.Vector3 | null = null, firm = 1, tool = false;
    for (const p of this.pins) {
      if (p.limb !== SIDES[i]) continue;
      const w = Math.min(1, this.hold(p, t));
      if (w <= 0) continue;
      const goalAt = this.pinned(p, t, new T.Vector3(), m, pelvis, s);
      // Siku mengikuti letak pegangannya, bukan letak tangan di posenya.
      const h = va.subVectors(goalAt, shoulder).multiplyScalar(1 / ARM).applyQuaternion(qa.copy(wp.torsoQ).invert()), way = elbowSide(h.setX(h.x * sd), new T.Vector3());
      way.x *= sd;
      if (swivel) way.applyQuaternion(qa.setFromAxisAngle(h.setX(h.x * sd).normalize(), swivel * sd * DEG));
      pole.lerp(way.applyQuaternion(wp.torsoQ), w);
      arcHand(want, goalAt, w, shoulder, wp.torsoQ, sd);
      touch.lerp(this.touch(i, p.by, t, tip), w);
      if (p.along && (w > 0.5 || !along)) { along = p.along(t).clone(); tool = p.tool ?? false; firm = Math.min(1, along.length()); if (firm > 1e-3) along.normalize(); else along = null; }
      if (w > held) { held = w; by = p.by; }
    }
    const forced = this.bent?.[i], turnedTo = forced && { axis: forced.axis.clone().applyQuaternion(wp.torsoQ), side: forced.side.clone().applyQuaternion(wp.torsoQ) };
    const room = this.room(t), wrist = new T.Vector3().copy(want).addScaledVector(vc.subVectors(want, shoulder).normalize(), -touch.length()), q = this.handQ[i], bow = new T.Vector3(), end = new T.Vector3();
    for (let k = 0; k < 5; k++) {
      end.copy(wrist); bow.copy(pole);
      clearArm(sd, shoulder, end, bow, DIM.upperArm, WRIST, room, 1, turnedTo);
      limb(shoulder, end, DIM.upperArm, WRIST, bow, 1, wp.elbow[i], wp.hand[i]);
      hz.subVectors(wp.hand[i], wp.elbow[i]).normalize();
      // Jempol di sisi tekuk siku: tangan yang menggantung, jempolnya ke depan.
      // Dihitung di bidang lengannya, bukan diproyeksikan: siku yang menekuk lebih dari siku-siku tidak membalik telapaknya.
      const line = vd.subVectors(wp.hand[i], shoulder).normalize(), side = vc.copy(bow).addScaledVector(line, -bow.dot(line)); hx.crossVectors(line, side).cross(hz);
      if (hx.lengthSq() < 1e-6) hx.set(0, 0, -1).applyQuaternion(wp.torsoQ).addScaledVector(hz, -hx.dot(hz));
      hx.normalize().multiplyScalar(-1);
      if (along) {
        // Menggenggam batang: lubang kepalannya searah batang itu, pergelangan menekuk seperlunya.
        const flipped = !tool && along.dot(hx) < 0 ? -1 : 1;
        hx.lerp(va.copy(along).multiplyScalar(flipped), held * firm).normalize();
        hz.addScaledVector(hx, -hz.dot(hx)).normalize();
      }
      hx.multiplyScalar(-sd);
      q.setFromRotationMatrix(basis.makeBasis(hx, hy_.crossVectors(hz, hx), hz));
      q.multiply(qh.setFromAxisAngle(Z, bend.roll * sd * DEG)).multiply(qh.setFromAxisAngle(Y, -bend.dev * sd * DEG)).multiply(qh.setFromAxisAngle(X, bend.flex * DEG));
      wrist.copy(want).sub(tip.copy(touch).applyQuaternion(q));
      if (wrist.distanceToSquared(wp.hand[i]) < 1e-7) break;
    }
    const local = qa.copy(wp.torsoQ).invert(), mine = this.bow[i];
    mine.axis.subVectors(wp.hand[i], shoulder).normalize();
    mine.side.copy(bow).addScaledVector(mine.axis, -bow.dot(mine.axis));
    if (mine.side.lengthSq() < 1e-8) mine.side.set(0, 0, -1).applyQuaternion(wp.torsoQ).addScaledVector(mine.axis, -mine.side.dot(mine.axis));
    mine.side.normalize().applyQuaternion(local); mine.axis.applyQuaternion(local);
    this.slip[i] = held > 0.95 && by !== 'wrist' ? tip.copy(touch).applyQuaternion(q).add(wp.hand[i]).distanceTo(want) * s : 0;
    this.squash[i ? 'armR' : 'armL'] = 1;
  }
  /** Kepala, badan, dan benda padat di sekitar tokoh ini, dalam ruang sebelum diskala. */
  private room(t: number): Room {
    if (this.around?.t === t) return this.around.room;
    const { wp } = this, s = this.home.scale, m = this.space?.(t), inv = m ? m.clone().invert() : null, turn = new T.Quaternion(), from = new T.Vector3(), out = new T.Vector3();
    if (m) m.decompose(new T.Vector3(), turn, new T.Vector3());
    const mid = wp.neckBase.clone();
    if (inv) mid.applyMatrix4(inv);
    const near = this.solids.filter((o) => o.near.distanceTo(mid) < o.reach + 1.1 * s);
    // Yang berlutut, merangkak, atau tergeletak: lantainya juga benda padat bagi siku dan lengannya.
    const on = this.surface ? this.floorAt(t) : 0, ground = this.surface && mid.y - this.surface(mid.x, mid.z, on) < 0.95 * s ? this.surface : null;
    const room: Room = {
      pelvis: wp.pelvis, chestQ: wp.torsoQ, head: wp.headC,
      solid: near.length || ground ? (p, away) => {
        from.copy(p).sub(wp.pelvis).multiplyScalar(s).add(wp.pelvis);
        if (inv) from.applyMatrix4(inv);
        let least = Infinity;
        for (const o of near) { const d = o.gap(from, out); if (d < least) { least = d; away?.copy(out); } }
        if (ground) { const d = from.y - ground(from.x, from.z, on); if (d < least) { least = d; away?.set(0, 1, 0); } }
        if (away && m) away.applyQuaternion(turn);
        return least / s;
      } : undefined,
    };
    this.around = { t, room };
    return room;
  }
  private around?: { t: number; room: Room };

  /**
   * Tatapan yang benar-benar sampai ke sasarannya. Mata bergerak dulu, kepala mengambil sisanya, punggung ikut berputar kalau
   * kepala saja tidak cukup. `head` di `gaze` hanya menambah bagian kepala, tidak pernah menguranginya sampai meleset.
   */
  private sightline(t: number, yaw: number, hy: number, hp: number) {
    const J = JOINT, twist = this.get('twist', t), lean = this.get('lean', t) + this.get('bend', t) + this.stoop;
    const fit = (y: number, p: number) => {
      const wide = y - twist, spine = clamp(Math.sign(wide) * Math.max(0, Math.abs(wide) - 38) * 0.45, -J.spine, J.spine);
      return { y: clamp(y, twist + spine - J.headYaw, twist + spine + J.headYaw), p: clamp(p, -J.headDown - 0.7 * Math.max(0, lean), J.headUp - 0.7 * lean), spine };
    };
    const calm = fit(hy, hp), flat = this.get('spin', t) || this.get('tumble', t) ? this.bodyTurn(t).invert() : null, rest = { x: this.face.ch.lookX.at(t), y: this.face.ch.lookY.at(t), ty: calm.y - hy, tp: calm.p - hp, spine: 0, miss: 0 };
    let last = -1;
    const list = this.gazes;
    for (let i = 0; i < list.length; i++) if (list[i].t <= t && (last < 0 || list[i].t >= list[last].t)) last = i;
    this.sight.on = false;
    if (last < 0) return { x: rest.x, y: rest.y, turnY: rest.ty, turnP: rest.tp, spine: 0 };
    /** Arah sasaran terhadap badannya, derajat: [menoleh −180..180, menengadah]. */
    const angles = (q: Gaze, when: number, head: number): [number, number] => {
      const at = Array.isArray(q.to) ? new T.Vector3(...q.to) : q.to!(when).clone(), from = this.headAt(when);
      let dx = at.x - from.x, dz = at.z - from.z, dy = at.y - from.y;
      // Orang yang berbaring: arahnya diukur dari badannya, bukan dari lantai.
      if (flat) { at.set(dx, dy, dz).applyQuaternion(flat); dx = at.x; dy = at.y; dz = at.z; }
      const a = Math.atan2(dx, dz) - (flat ? 0 : head);
      return [Math.atan2(Math.sin(a), Math.cos(a)) / DEG, Math.atan2(dy, Math.hypot(dx, dz)) / DEG];
    };
    const aim = (q: Gaze | undefined, when: number) => {
      if (!q?.to) return rest;
      const [a, b] = angles(q, when, yaw);
      if (Math.abs(a) < 20 || flat) return toward(q, a, b);
      // Sasarannya pindah dari satu sisi punggung ke sisi lain selagi badannya berputar: kepalanya menyapu lewat depan, tidak meloncat.
      const lo = this.cutBefore(t), hi = Math.min(...this.cuts.filter((c) => c > t), Infinity), at = (k: number) => angles(q, when === t ? t + k : when, (this.get('yaw', t + k) + this.get('turn', t + k)) * DEG)[0];
      let sum = 0, all = 0;
      for (let k = -SWEEP; k <= SWEEP; k++) {
        if (k && (t + k < lo || t + k >= hi)) continue;
        const c = 1 + Math.cos((Math.PI * k) / (SWEEP + 1)), p = k ? at(k) : a;
        sum += c * Math.sign(Math.abs(p) > 90 ? p : a); all += c;
      }
      const left = (sum / all + 1) / 2;
      if (left > 0.001 && left < 0.999) {
        const A = toward(q, a > 0 ? a : a + 360, b), B = toward(q, a > 0 ? a - 360 : a, b);
        return { x: lerp(B.x, A.x, left), y: lerp(B.y, A.y, left), ty: lerp(B.ty, A.ty, left), tp: lerp(B.tp, A.tp, left), spine: lerp(B.spine, A.spine, left), miss: 0 };
      }
      return toward(q, a, b);
    };
    const toward = (q: Gaze, a: number, b: number) => {
      const share = (d: number, ease: number) => { const most = q.head * d, need = Math.sign(d) * Math.max(0, Math.abs(d) - ease); return Math.abs(most) > Math.abs(need) ? most : need; };
      const f = fit(hy + share(a - hy, J.eyeYaw), hp + share(b - hp, J.eyePitch)), x = clamp(a - f.y, -J.eyeYawMax, J.eyeYawMax), y = clamp(b - f.p, -J.eyePitchMax, J.eyePitchMax);
      return { x: x / 42, y: y / 32, ty: f.y - hy, tp: f.p - hp, spine: f.spine, miss: Math.hypot(a - f.y - x, b - f.p - y) };
    };
    /** Tatapan ke-`i` di frame `when`. Kalau ia menyela tatapan yang belum sampai, berangkatnya dari tempat matanya saat itu. */
    const seen = (i: number, when: number): { x: number; y: number; ty: number; tp: number; spine: number; miss: number; there: boolean } => {
      const now = list[i], b = aim(now, when), u = reach('soft', (when - now.t) / now.d), uh = now.d > 0.2 ? reach('soft', (when - now.t - 0.6) / (now.d * 1.9 + 2)) : u, there = u >= 1 && uh >= 1;
      if (there) return { ...b, there };
      let before = -1;
      for (let j = 0; j < list.length; j++) if (list[j].t < now.t && (before < 0 || list[j].t >= list[before].t)) before = j;
      const a = before < 0 ? rest : seen(before, now.t);
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), ty: lerp(a.ty, b.ty, uh), tp: lerp(a.tp, b.tp, uh), spine: lerp(a.spine, b.spine, uh), miss: b.miss, there };
    };
    const e = seen(last, t);
    this.sight.on = !!list[last].to && e.there;
    this.sight.miss = e.miss;
    return { x: e.x, y: e.y, turnY: e.ty, turnP: e.tp, spine: e.spine };
  }

  /** Arah mata ke sasaran, dan bagian kepala yang ikut menoleh. */
  private eyes(t: number, yaw: number, hy: number, hp: number) {
    let x = this.face.ch.lookX.at(t), y = this.face.ch.lookY.at(t), turnY = 0, turnP = 0;
    const list = this.gazes;
    let last = -1;
    for (let i = 0; i < list.length; i++) if (list[i].t <= t && (last < 0 || list[i].t >= list[last].t)) last = i;
    if (last < 0) return { x, y, turnY, turnP };
    const now = list[last], prev = list.filter((q) => q.t < now.t).sort((a, b) => b.t - a.t)[0], u = reach('snap', (t - now.t) / now.d), uh = reach('snap', (t - now.t) / (now.d > 0.2 ? now.d * 1.7 + 1 : now.d));
    const aim = (q: Gaze | undefined, when: number) => {
      if (!q?.to) return { x, y, ty: 0, tp: 0 };
      const at = Array.isArray(q.to) ? new T.Vector3(...q.to) : q.to(when).clone(), s = this.home.scale;
      const top = this.height(t) + s * (DIM.ankleH + LEG * this.get('hip', t) + DIM.torsoLen + DIM.headR);
      const dx = at.x - this.get('x', t), dz = at.z - this.get('z', t), dy = at.y - top;
      let a = Math.atan2(dx, dz) - yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a)) / DEG;
      const b = Math.atan2(dy, Math.hypot(dx, dz)) / DEG;
      const ty = clamp(a - hy, -110, 110) * q.head, tp = clamp(b - hp, -55, 55) * q.head;
      return { x: clamp((a - hy - ty) / 42, -1.05, 1.05), y: clamp((b - hp - tp) / 32, -1.05, 1.05), ty, tp };
    };
    // Sasaran lama dibekukan di saat mata mulai pindah.
    const b = aim(now, t), a = t - now.t > now.d * 12 + 12 ? b : aim(prev, now.t);
    x = lerp(a.x, b.x, u); y = lerp(a.y, b.y, u); turnY = lerp(a.ty, b.ty, uh); turnP = lerp(a.tp, b.tp, uh);
    return { x, y, turnY, turnP };
  }

  /** Mulut yang sedang bicara, atau null. Diperhalus dua frame supaya bibirnya tidak bergetar. */
  private mouth(t: number) {
    const q = this.talks.find((k) => t >= k.t0 && t < k.t1);
    if (!q) return null;
    const a = q.at(t), b = q.at(t - 0.7), fade = Math.min(1, (t - q.t0) / 1.5, (q.t1 - t) / 2);
    return { open: (a.open * 0.6 + b.open * 0.4) * fade, round: a.round * 0.6 + b.round * 0.4, live: fade, nod: q.nod };
  }

  private mood(t: number, x: number, y: number) {
    const p = this.params as unknown as Record<string, number>;
    for (const k of Object.keys(CALM) as FaceKey[]) p[k] = this.face.ch[k].at(t);
    p.lookX = x; p.lookY = y;
    p.phase = t;
    // Bicara: rahang mengikuti rekamannya, rasa di mata, alis, dan lengkung bibir tetap milik wajahnya.
    const word = this.mouth(t);
    if (word) {
      const k = word.live, u = word.open, wide = lerp(0.62, 0.2, word.round), keep = p.mouthOpen > 0.7 ? 0.35 : 0;
      p.mouthOpen = lerp(p.mouthOpen, Math.max(0.02, keep + u * (1.05 - keep * 0.6)), k);
      p.mouthW = lerp(p.mouthW, clamp(p.mouthW * 0.45 + wide * 0.6, 0.18, 0.95), k);
      p.mouthRound = lerp(p.mouthRound, clamp((word.round - 0.45) * 1.7, 0, 1), k);
      p.teeth = lerp(p.teeth, u > 0.25 ? 0.75 : 0.3, k); p.tongue = lerp(p.tongue, u > 0.45 ? 0.7 : 0, k);
      for (const q of ['grit', 'wave', 'lick', 'puff', 'drool']) p[q] *= 1 - k * (q === 'puff' ? 0.6 : 0.9);
    }
    let open = 1;
    for (const [b, n] of this.blinks) if (t >= b && t <= b + n) open = Math.min(open, Math.abs(((t - b) / n) * 2 - 1) * 0.9);
    p.eyeOpen = clamp(p.eyeOpen * (p.happy > 0.6 ? 1 : open), 0, 1.1);
    p.mouthOpen = Math.max(0, p.mouthOpen);
    this.version++;
  }

  /** Seberapa dadanya mengembang sekarang, 0..1. Dipakai mesh badannya, dan apa pun yang bersandar di dada itu: selimut, tangan. */
  breath(t: number) {
    if (this.elastic) return 0;
    const paced = this.get('paced', t), own = 1 - clamp(paced, 0, 1);
    return Math.max(0, this.get('puff', t) / Math.max(1, paced) + own * 0.36 * clamp(this.get('life', t), 0, 1) * lungs(((t / 24) * 14) / 60 + this.home.seed * 0.37));
  }
  /** Gambar ke badan tokoh, termasuk regang, gepeng, leher, dan topi. */
  draw(t: number, view: StickmanView, wardrobe?: { updateWorld(wp: WorldPose, tilt?: boolean): void }) {
    this.cache.t = NaN;
    const wp = this.sample(t), { group, headGroup } = view, s = this.home.scale, q = this.squash;
    this.cache.t = t;
    group.scale.setScalar(s);
    view.applyWorldPose(wp, { face: { p: this.params, version: this.version } } as unknown as Parameters<StickmanView['applyWorldPose']>[1]);
    wardrobe?.updateWorld(wp, true);
    // Regang badan dari lantai: tinggi naik, lebar menyusut, isinya tetap.
    const ky = 1 + q.body, kx = 1 / Math.sqrt(Math.max(0.3, ky)), px = wp.pelvis.x, pz = wp.pelvis.z, py = q.floor + Math.max(0, this.height(t) - this.floorAt(t));
    const along = this.get('sqa', t) > 0.5;
    group.matrixAutoUpdate = true;
    if (along && q.body) {
      // Regang searah punggung: putar, regang, putar balik, di sekitar pinggul.
      const back = qa.copy(wp.torsoQ), m = new T.Matrix4().makeTranslation(px, wp.pelvis.y, pz).multiply(new T.Matrix4().makeRotationFromQuaternion(back)).multiply(new T.Matrix4().makeScale(kx, ky, kx)).multiply(new T.Matrix4().makeRotationFromQuaternion(back.clone().invert())).multiply(new T.Matrix4().makeTranslation(-px, -wp.pelvis.y, -pz));
      group.updateMatrix();
      group.matrix.premultiply(m);
      group.matrixAutoUpdate = false;
      group.matrixWorldNeedsUpdate = true;
    } else {
      group.position.set(px + kx * (group.position.x - px), py + ky * (group.position.y - py), pz + kx * (group.position.z - pz));
      group.scale.set(s * kx, s * ky, s * kx);
    }
    const hy = (1 + q.head) / (along ? 1 : ky), hx = 1 / Math.sqrt(Math.max(0.35, 1 + q.head)) / (along ? 1 : kx);
    headGroup.scale.set(hx, hy, hx);
    headGroup.position.addScaledVector(vb.set(0, 1, 0).applyQuaternion(wp.headQ), DIM.headR * 0.92 * (hy - 1));
    for (const [i, k] of [q.armL, q.armR].entries()) {
      const thin = 1 / Math.sqrt(k);
      for (const seg of [view.upper[i], view.fore[i]]) { seg.scale.x *= thin; seg.scale.z *= thin; }
    }
    if (!this.elastic) { this.drawHands(t, view); view.contactShadow.visible = this.spot; view.contactShadow.userData.off = !this.spot; swell(view, this.breath(t)); }
    const hat = headGroup.getObjectByName('Hat');
    if (hat) {
      const r = (hat.userData.rest ??= { y: hat.position.y, x: hat.rotation.x, z: hat.rotation.z });
      hat.position.y = r.y + Math.min(0.42, q.hat);
      hat.rotation.x = r.x + (clamp(q.hatX, -16, 16) + q.hatT) * DEG + Math.min(0.5, q.hat * 1.4);
      hat.rotation.z = r.z + clamp(q.hatZ, -16, 16) * DEG;
    }
    let neck = group.getObjectByName('Neck') as T.Mesh | undefined;
    if (q.neck > 0.02) {
      if (!neck) {
        neck = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 20), (view.headBall.material as T.Material).clone());
        (neck.material as T.MeshToonMaterial).map = null;
        const ink = new T.Mesh(new T.CylinderGeometry(1.24, 1.24, 1, 20, 1, true), view.torsoOutCyl.material);
        neck.add(ink);
        neck.name = 'Neck';
        neck.castShadow = true;
        group.add(neck);
      }
      const a = va.copy(wp.neckBase), b = vb.copy(headGroup.position).addScaledVector(vc.set(0, 1, 0).applyQuaternion(wp.headQ), -DIM.headR * 0.8), len = a.distanceTo(b), r = 0.052 / Math.sqrt(1 + q.neck * 2.4);
      neck.position.copy(a).add(b).multiplyScalar(0.5);
      neck.quaternion.setFromUnitVectors(Y, vc.subVectors(b, a).normalize());
      neck.scale.set(r, len, r);
      neck.visible = true;
    } else if (neck) neck.visible = false;
    return wp;
  }
  /** Tangan berjari menggantikan bola tangan bawaan. */
  private drawHands(t: number, view: StickmanView) {
    const { group } = view, wp = this.wp;
    const models: HandModel[] = (group.userData.fingers ??= ([1, -1] as const).map((sd, i) => {
      const skin = view.hands[i].material as T.MeshStandardMaterial, bare = !view.hands[i].userData.glove;
      const keep = skin.defines?.CHAR_KEEP, nail = bare ? characterMaterial({ color: skin.color.clone().lerp(new T.Color(0xfff1ea), 0.42), roughness: 0.6, ...(keep !== undefined && { keep: Number(keep) }) }) : null;
      const h = new HandModel(sd, skin, view.handOutlines[i].material as T.Material, nail, this.steady ? 0 : 1);
      group.add(h.group);
      return h;
    }));
    for (const i of [0, 1] as const) {
      view.hands[i].visible = view.handOutlines[i].visible = false;
      models[i].group.position.copy(wp.hand[i]);
      models[i].group.quaternion.copy(this.handQ[i]);
      models[i].pose(this.fingers(i, t));
    }
  }
  /** Kembalikan tubuh yang dipinjam ke tangan bolanya. */
  static release(view: StickmanView) {
    const models = view.group.userData.fingers as HandModel[] | undefined;
    if (!models) return;
    for (const h of models) h.group.removeFromParent();
    delete view.group.userData.fingers;
    view.contactShadow.visible = true;
    for (const i of [0, 1]) view.hands[i].visible = view.handOutlines[i].visible = true;
  }
}
