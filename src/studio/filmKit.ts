/**
 * filmKit.ts — Builder scene film Rigmo Max (DSL ringkas) untuk menyusun RigmoProject:
 * aktor & kuda, gerak, akting (pose/ekspresi/arah kepala), dialog bersuara dari manifest TTS,
 * aksi kuda, naik/turun kuda, ragdoll, SFX, dan shot kamera sinematik per cut.
 *
 * Waktu ditulis dalam DETIK (s) → dikonversi ke frame 24 fps.
 * Konvensi arah: heading derajat; maju = (sin h, cos h): 0 = +z (selatan), 90 = +x (timur), 180 = utara, −90 = barat.
 */
import type { Expression } from '../sim/face';
import type { HorseCoatId } from '../sim/horseModel';
import type { DismountVariant } from '../sim/horseRider';
import type { AspectKey } from '../sim/engine';
import { GRAPHICS } from '../graphics/clips';
import type { SceneLook } from '../look/look';
import type { Gesture } from './cast';
import { RECORDINGS, recordingUrl, type MoodId, type RecordingId, type Sound } from '../sound/library';
import {
  CAM_PALETTE,
  createDefaultCamera,
  makeCurve,
  type ActorTargetBone,
  type CamCut,
  type CamTransformKey,
  type CurvePresetId,
  type AudioTrack,
  type MotionClip2D,
  type RigmoCamera,
  type RigmoProject,
  splitTransformKeys,
} from './rigmoFormat';
import { FPS, lineFrames, type Actor, type HandProp, type HorseActor, type SceneKey, type V3 } from './scene';

export interface VoiceEntry {
  id: string;
  speaker: string;
  text: string;
  src: string;
  duration: number;
  speechEnd: number;
  levels: number[];
  gain: number;
}
export interface VoiceManifest {
  lines: Record<string, VoiceEntry>;
}

export const fr = (s: number) => Math.round(s * FPS);
const urlOf = (what: string) => (what in RECORDINGS ? recordingUrl(what as RecordingId) : what);

/**
 * Sistem DOF Rigmo memakai `aperture` sebagai KEKUATAN blur (0 = tajam, makin besar makin kabur), bukan f-stop.
 * Builder menerima f-stop sungguhan lalu mengonversi: f/16 → 0 (tajam total), f/8 ≈ 1, f/5.6 ≈ 2, f/2.8 ≈ 5, f/2 ≈ 7.4.
 */
export function fstopToBlur(fstop: number) {
  return Math.max(0, +(17 / Math.max(1, fstop) - 1.06).toFixed(2));
}

/** Scene yang ditulis sebagai kode: ekspor `default` dari projects/<project>/skrip/<scene>/scene.ts, lalu `npm run scene -- <project>/<scene>`. */
export interface FilmSource {
  /** Folder di `projects/`. Dibuat bila belum ada. */
  project: string;
  title: string;
  /** Base map untuk project baru. Project yang sudah ada memakai map miliknya. */
  map: string;
  /** Look scene: id preset, atau lengkap dengan klip dan key-nya (`shotLooks` di acting/scene.ts). */
  look?: string | SceneLook;
  build(): RigmoProject;
}

/* ───────── spesifikasi kamera ───────── */

interface TKBase {
  /** detik absolut di scene */
  at: number;
  curve?: Exclude<CurvePresetId, 'custom'>;
  smooth?: number;
}
/** Kamera diam/dolly: mata & titik bidik dunia. */
export interface TKPoint extends TKBase {
  mode: 'point';
  eye: V3;
  target: V3;
}
/** Mata tetap (atau dolly), bidikan mengunci tulang aktor (+ offset bidik). */
export interface TKLook extends TKBase {
  mode: 'look';
  actor: string;
  eye: V3;
  bone?: ActorTargetBone;
  aim?: V3;
  yaw?: number;
  pitch?: number;
}
/** Kamera mengikuti POSISI aktor (offset dunia, tidak ikut rotasi), bidik tulang aktor. */
export interface TKFollow extends TKBase {
  mode: 'follow';
  actor: string;
  offset: V3;
  /** time offset (detik): posisi kamera tertinggal dari aktor seperti operator sungguhan */
  lag?: number;
  bone?: ActorTargetBone;
  aim?: V3;
  yaw?: number;
  pitch?: number;
}
export type TK = TKPoint | TKLook | TKFollow;

export interface ShotSpec {
  label: string;
  /** panjang fokus (mm) di awal shot; `focalTo` = zoom perlahan sampai akhir shot */
  focal: number;
  focalTo?: number;
  /** f-stop sungguhan (kecil = latar blur, 16 = tajam total) — dikonversi lewat `fstopToBlur`. */
  aperture?: number;
  /** guncangan kamera 0..1 & frekuensi Hz (2.5 handheld, 9 derap kuda, 14 benturan) */
  shake?: number;
  shakeFreq?: number;
  /** lonjakan guncangan sesaat: [detik, besar, frekuensi] */
  jolts?: Array<[number, number, number]>;
  exposure?: number;
  /** key exposure tambahan: [detik, nilai] (mis. fade ke hitam) */
  exposureKeys?: Array<[number, number]>;
  /** Rack focus manual: [detik, jarak fokus m] (autofocus mati selama shot). */
  focusKeys?: Array<[number, number]>;
  roll?: number;
  /** Zoom otomatis menurut jarak (subjek selalu setinggi `frameHeight` m di bingkai). */
  autoZoom?: { frameHeight: number; min?: number; max?: number };
  /** Zoom berkunci: [detik, focal mm] (kurva halus sineInOut antar key). */
  focalKeys?: Array<[number, number]>;
  keys: TK[];
}

interface PendingShot {
  start: number;
  spec: ShotSpec;
  /** shot di dalam jeda sisipan (`gapShot`): indeks jeda; `start` & waktu key = detik relatif awal jeda */
  gap?: number;
}

/* ───────── builder ───────── */

export class SceneBuilder {
  private n = 0;
  readonly keys: SceneKey[] = [];
  readonly actors: Actor[] = [];
  readonly horses: HorseActor[] = [];
  private shots: PendingShot[] = [];
  /** Pemetaan waktu (detik skrip → detik scene), mis. menyisipkan jeda tanpa menulis ulang semua angka. */
  warp: (t: number) => number = (t) => t;
  /** konverter waktu khusus (dipakai saat membangun kamera shot di dalam jeda sisipan) */
  private fo: ((t: number) => number) | null = null;
  private f(t: number): number {
    return this.fo ? this.fo(t) : fr(this.warp(t));
  }
  /** Jeda sisipan: detik skrip `at`, lama `dur` detik (dalam urutan dipanggil). */
  private gaps: Array<{ at: number; dur: number }> = [];
  private rebuildWarp() {
    const wins = [...this.slowWindows];
    const gaps = [...this.gaps];
    this.warp = (t) => {
      let o = t;
      for (const [a, b, r] of wins) if (t > a) o += (Math.min(t, b) - a) * (1 / r - 1);
      for (const g of gaps) if (t >= g.at && t > 0) o += g.dur;
      return o;
    };
  }
  /** Frame awal jeda ke-i di timeline akhir. */
  private gapStartF(i: number): number {
    const g = this.gaps[i];
    let o = g.at;
    for (const [a, b, r] of this.slowWindows) if (g.at > a) o += (Math.min(g.at, b) - a) * (1 / r - 1);
    this.gaps.forEach((h, j) => {
      if (h.at < g.at || (h.at === g.at && j < i)) o += h.dur;
    });
    return fr(o);
  }
  /**
   * SISIPKAN WAKTU tanpa mengubah angka lain: semua kejadian pada detik skrip ≥ `at` (kecuali keadaan awal t=0)
   * mundur `dur` detik — termasuk key yang SUDAH ditulis sebelum panggilan ini. Selama jeda, adegan diam di keadaannya
   * (aktor idle); isi jeda dengan `gapShot`. `at = 0` → memperpanjang intro, `at = durasi` → menambah di akhir.
   * Sisipkan di antara aksi (bukan di tengah jalan/ucapan) agar gerak tidak melar.
   */
  insert(at: number, dur: number) {
    const outF = this.f(at);
    const df = fr(dur);
    const moved = (frame: number) => frame >= outF && frame > 0;
    for (const k of this.keys) if (moved(k.frame)) k.frame += df;
    for (const x of this.fxList) {
      if (moved(x.f0)) x.f0 += df;
      if (moved(x.f1)) x.f1 += df;
    }
    for (const a of [...this.musicTracks, ...this.ambienceTracks]) {
      if (moved(a.f0)) a.f0 += df;
      if (moved(a.f1)) a.f1 += df;
    }
    this.gaps.push({ at, dur });
    this.rebuildWarp();
    return this.gaps.length - 1;
  }
  /** Shot di dalam jeda sisipan pada detik skrip `at` (indeks jeda terakhir di titik itu); waktu key = detik sejak awal jeda. */
  gapShot(at: number, offset: number, spec: ShotSpec) {
    let gi = -1;
    this.gaps.forEach((g, i) => {
      if (g.at === at) gi = i;
    });
    if (gi < 0) throw new Error(`gapShot: there is no insert() at second ${at}`);
    this.shots.push({ start: offset, spec, gap: gi });
    return this;
  }
  private slowWindows: Array<[number, number, number]> = [];
  private fxList: Array<{ kind: 'bullet'; f0: number; f1: number; from: string; to: string } | { kind: 'slideDoor'; f0: number; f1: number; name: string; dz: number }> = [];
  private graphics: Array<{ gap?: number; t0: number; t1: number; id: string; data: MotionClip2D['data']; full: boolean }> = [];

  /** Grafis dari katalog di atas gambar 3D: `b.graphic(2, 5, 'judul', { judul: 'Copper Valley' })`. */
  graphic(t0: number, t1: number, id: string, data: MotionClip2D['data'] = {}) {
    this.graphics.push({ t0, t1, id, data, full: false });
    return this;
  }
  /** Layar penuh yang disisipkan pada detik `at`. Kejadian sesudahnya bergeser, jadi gerak dan kamera tetap pas. */
  insertGraphic(at: number, dur: number, id: string, data: MotionClip2D['data'] = {}) {
    this.graphics.push({ gap: this.insert(at, dur), t0: 0, t1: dur, id, data, full: true });
    return this;
  }

  /** Slow-motion sungguhan: detik skrip [t0, t1] diputar dengan laju `rate` (simulasi ikut melambat). Panggil sebelum key lain. */
  slowmo(t0: number, t1: number, rate: number) {
    this.slowWindows.push([t0, t1, rate]);
    this.rebuildWarp();
    return this;
  }

  /** Geser daun pintu bernama (mesh peta) sejauh dz meter di sumbu z dunia, dari detik t0 ke t1. */
  slideDoor(name: string, t0: number, t1: number, dz: number) {
    this.fxList.push({ kind: 'slideDoor', f0: this.f(t0), f1: this.f(t1), name, dz });
    return this;
  }

  /** Peluru dari `from` (detik t0) mengenai `to` (detik t1); kamera bisa mengikutinya sebagai aktor 'bullet'. */
  bullet(t0: number, t1: number, from: string, to: string) {
    this.fxList.push({ kind: 'bullet', f0: this.f(t0), f1: this.f(t1), from, to });
    return this;
  }

  constructor(
    readonly id: string,
    readonly title: string,
    private vo: VoiceManifest
  ) {}

  private kid(p: string) {
    return `${this.id}_${p}${++this.n}`;
  }

  actor(id: string, character: string, name: string, x: number, z: number, heading: number, pose: Gesture = 'idle', expression: Expression = 'neutral', head = 0, y?: number) {
    this.actors.push({ id, character, name, x, z, y, heading, pose, expression, left: 0, right: 0, head });
    return this;
  }

  horse(id: string, name: string, coat: HorseCoatId, x: number, z: number, heading: number, rider?: string) {
    this.horses.push({ id, name, coat, x, z, heading, initialRider: rider });
    return this;
  }

  /** Aktor tiba di (x,z) tepat pada detik `t` (berangkat dari key move sebelumnya). */
  move(actor: string, t: number, x: number, z: number, heading: number, y?: number, strafe = false) {
    this.keys.push({ id: this.kid('mv'), kind: 'move', frame: this.f(t), actor, x, z, y, heading, ...(strafe ? { strafe } : {}) });
    return this;
  }

  /** Drive a drawn route from the previous move mark. Intermediate bends do not stop the actor. */
  path(actor: string, t: number, x: number, z: number, heading: number, path: import('./actorPath').ActorPath, y?: number) {
    this.keys.push({ id: this.kid('mv'), kind: 'move', frame: this.f(t), actor, x, z, y, heading, path });
    return this;
  }

  /** Akting: pose tubuh, ekspresi wajah, arah kepala (derajat), angkat lengan kiri/kanan opsional. */
  act(
    actor: string,
    t: number,
    pose: Gesture,
    expression: Expression,
    head = 0,
    left = 0,
    right = 0,
    opts: { seat?: number; prop?: HandProp; pitch?: number } = {},
  ) {
    this.keys.push({ id: this.kid('ps'), kind: 'pose', frame: this.f(t), actor, pose, expression, head, left, right, ...opts });
    return this;
  }

  /** Dialog teks (subtitle) tanpa audio: mulut bergerak menurut teks. Mengembalikan detik saat ucapan selesai. */
  line(actor: string, t: number, text: string, cps = 15) {
    const dur = SceneBuilder.talkSec(text, cps);
    this.keys.push({ id: this.kid('ln'), kind: 'line', frame: this.f(t), actor, text, dur });
    return t + dur;
  }
  /**
   * Durasi ucapan obrolan santai: ±15 huruf/detik + jeda nyata untuk "..." (0.45 s), tanda tanya/seru (0.15 s)
   * dan titik/koma di tengah kalimat (0.2/0.1 s) — sesuai intonasi naskah untuk TTS nanti.
   */
  static talkSec(text: string, cps = 15) {
    const letters = text.replace(/[^\p{L}\p{N}]/gu, '').length;
    const ell = (text.match(/\.\.\.+|…/g) ?? []).length;
    const qx = (text.match(/[?!]+/g) ?? []).length;
    const dots = (text.replace(/\.\.\.+|…/g, '').match(/\.(?=\s)/g) ?? []).length;
    const commas = (text.match(/,/g) ?? []).length;
    return Math.max(0.6, letters / cps + ell * 0.45 + qx * 0.15 + dots * 0.2 + commas * 0.1 + 0.15);
  }
  /** Lama tampil subtitle (detik) untuk teks. */
  lineLen(text: string) {
    return lineFrames(text) / FPS;
  }

  /** Dialog bersuara dari manifest. Mengembalikan detik saat ucapan selesai. */
  say(actor: string, t: number, lineId: string, opts: { caption?: boolean } = {}) {
    const v = this.vo.lines[lineId];
    if (!v) throw new Error(`voice line ${lineId} is not in the manifest`);
    this.keys.push({
      id: this.kid('ln'),
      kind: 'line',
      frame: this.f(t),
      actor,
      text: v.text,
      voice: { src: v.src, duration: v.duration, gain: v.gain, levels: v.levels },
      ...(opts.caption === false ? { caption: false } : {}),
    });
    return t + v.speechEnd;
  }
  /** Lama ucapan efektif (detik). */
  dur(lineId: string) {
    const v = this.vo.lines[lineId];
    if (!v) throw new Error(`voice line ${lineId} is not in the manifest`);
    return v.speechEnd;
  }

  /** Perintah kuda menuju (x,z) dengan kecepatan m/s (≈1.8 jalan, 3.8 trot, 7.6 gallop; 0 = berhenti). */
  ride(horse: string, t: number, x: number, z: number, speed: number, spur = false, exitSpeed = 0, path?: Array<[number, number, number, number]>) {
    this.keys.push({
      id: this.kid('hm'), kind: 'horseMove', frame: this.f(t), horse, x, z, speed, spur,
      ...(exitSpeed > 0 ? { exitSpeed } : {}),
      ...(path?.length ? { path } : {}),
    });
    return this;
  }
  horseDo(horse: string, t: number, action: 'rear' | 'jump' | 'slidingStop' | 'ragdoll' | 'stop', normalX?: number, normalZ?: number) {
    this.keys.push({ id: this.kid('ha'), kind: 'horseAction', frame: this.f(t), horse, action, normalX, normalZ });
    return this;
  }
  mount(actor: string, horse: string, t: number, mode: 'standing' | 'running' | 'immediate') {
    this.keys.push({ id: this.kid('mt'), kind: 'mount', frame: this.f(t), actor, horse, mode });
    return this;
  }
  dismount(actor: string, horse: string, t: number, variant?: DismountVariant, braking = false) {
    this.keys.push({ id: this.kid('dm'), kind: 'dismount', frame: this.f(t), actor, horse, variant, isBraking: braking });
    return this;
  }
  ragdoll(actor: string, t: number, impulse: V3, revive = true, reviveDelay?: number) {
    this.keys.push({ id: this.kid('rg'), kind: 'ragdoll', frame: this.f(t), actor, impulse, includeRevive: revive,
      ...(reviveDelay !== undefined ? { reviveDelay } : {}) });
    return this;
  }
  jump(actor: string, t: number, height = 0.5) {
    this.keys.push({ id: this.kid('jp'), kind: 'jump', frame: this.f(t), actor, height });
    return this;
  }
  sfx(t: number, sound: Sound, gain = 0.9, from?: string) {
    this.keys.push({ id: this.kid('sx'), kind: 'sound', frame: this.f(t), sound, gain, ...(from ? { from } : {}) });
    return this;
  }
  private musicTracks: AudioTrack[] = [];
  private ambienceTracks: AudioTrack[] = [];
  /** Musik (detik skrip t0→t1) dari katalog suara atau url sendiri. Mengecil sendiri saat ada dialog. */
  music(t0: number, t1: number, what: RecordingId | `/${string}` | `media/${string}`, gain = 0.6, fadeIn = 1.5, fadeOut = 2, offset = 0) {
    this.musicTracks.push({ url: urlOf(what), f0: this.f(t0), f1: this.f(t1), gain, fadeIn, fadeOut, offset });
    return this;
  }
  /** Suasana (angin, jangkrik, keramaian), diulang bila lebih pendek dari rentang. */
  ambience(t0: number, t1: number, what: RecordingId | `/${string}` | `media/${string}`, gain = 0.35, fadeIn = 2, fadeOut = 2, offset = 0) {
    this.ambienceTracks.push({ url: urlOf(what), f0: this.f(t0), f1: this.f(t1), gain, fadeIn, fadeOut, offset });
    return this;
  }
  /** Satu file berisi mix jadi. Selama diputar, efek, derap, dan musik lain diam. */
  mix(t0: number, t1: number, url: `/${string}` | `media/${string}`) {
    this.musicTracks.push({ url, f0: this.f(t0), f1: this.f(t1), gain: 1, fadeIn: 0, fadeOut: 0, offset: 0, direct: true });
    return this;
  }

  /** Cut ke shot baru pada detik `t` (berlaku sampai shot berikutnya). */
  shot(t: number, spec: ShotSpec) {
    this.shots.push({ start: t, spec });
    return this;
  }

  build(durationSec: number, opts: { mapId?: string; aspect?: AspectKey; mood?: MoodId; summary?: string; workEye?: V3; workTarget?: V3 } = {}): RigmoProject {
    const duration = this.f(durationSec);
    const conv = (s: PendingShot) => (s.gap === undefined ? null : ((base: number) => (t: number) => base + fr(t))(this.gapStartF(s.gap)));
    const shots = this.shots
      .map((s, n) => ({ s, n, f0: s.gap === undefined ? this.f(s.start) : conv(s)!(s.start) }))
      .sort((a, b) => a.f0 - b.f0 || a.n - b.n);
    const cameras: RigmoCamera[] = [];
    const cuts: CamCut[] = [];
    shots.forEach(({ s, f0 }, i) => {
      const endF = i + 1 < shots.length ? shots[i + 1].f0 : duration;
      this.fo = conv(s);
      const cam = this.makeCamera(`${this.id}_cam${String(i + 1).padStart(2, '0')}`, s, endF, i);
      this.fo = null;
      cameras.push(cam);
      cuts.push({ id: `${this.id}_cut${i + 1}`, frame: f0, cameraId: cam.id, label: s.spec.label });
    });
    const motionClips = this.graphics.map((m, i): MotionClip2D => {
      const spec = GRAPHICS.find((g) => g.id === m.id);
      if (!spec) throw new Error(`Graphic "${m.id}" is not in src/graphics/clips.ts`);
      const at = (t: number) => (m.gap !== undefined ? this.gapStartF(m.gap) + fr(t) : this.f(t)), f0 = at(m.t0);
      return { id: `${this.id}_mc${i + 1}`, sceneId: m.id, label: spec.label, mode: m.full ? 'full2d' : 'overlay3d', f0, f1: Math.max(f0 + 1, at(m.t1)), ...(Object.keys(m.data ?? {}).length ? { data: m.data } : {}) };
    });
    const first = cameras[0];
    return {
      id: this.id,
      title: this.title,
      mapId: opts.mapId ?? '',
      summary: opts.summary ?? '',
      fps: FPS,
      duration,
      workArea: [0, duration],
      aiStage: {
        actors: this.actors,
        horses: this.horses,
        keys: [...this.keys].sort((a, b) => a.frame - b.frame),
        ...(this.fxList.length ? { fx: this.fxList } : {}),
        ...(this.musicTracks.length ? { music: this.musicTracks } : {}),
        ...(this.ambienceTracks.length ? { ambience: this.ambienceTracks } : {}),
      },
      audioMood: opts.mood,
      cinematography: {
        aspect: opts.aspect ?? '2.39:1',
        passepartout: 0.86,
        guides: 'thirds',
        workCamera: { eye: opts.workEye ?? (first ? [...first.eye] as V3 : [0, 3, 8]), yaw: 0, pitch: 0.25, dist: 6, target: opts.workTarget ?? (first ? [...first.target] as V3 : [0, 1, 0]) },
        cameras,
        cuts,
        ...(motionClips.length ? { motionClips } : {}),
        // slow-mo dari skrip → region yang bisa diedit user (frame film; tanpa ramp)
        ...(this.slowWindows.length
          ? {
              timeWarps: this.slowWindows.map(([a, b, r], i) => ({
                id: `tw_${this.id}_${i}`,
                f0: this.f(a),
                f1: this.f(b),
                rate: r,
                rampIn: 0,
                rampOut: 0,
                curveIn: makeCurve('sineInOut'),
                curveOut: makeCurve('sineInOut'),
              })),
            }
          : {}),
      },
    };
  }

  private makeCamera(id: string, s: PendingShot, endF: number, idx: number): RigmoCamera {
    const sp = s.spec;
    const k0 = sp.keys[0];
    const eye0: V3 = k0.mode === 'follow' ? [0, 0, 0] : k0.eye;
    const tgt0: V3 = k0.mode === 'point' ? k0.target : [0, 0, 0];
    const cam = createDefaultCamera(id, sp.label, CAM_PALETTE[idx % CAM_PALETTE.length], eye0, tgt0, sp.focal);
    const keys = sp.keys.map((k) => this.transformKey(k)), tk = keys[0];
    Object.assign(cam, splitTransformKeys(keys));
    Object.assign(cam, {
      eye: tk.eye,
      aimMode: tk.aimMode,
      target: tk.target,
      followOffset: tk.followOffset,
      followLocal: false,
      actorId: tk.actorId,
      actorBone: tk.actorBone,
      aimYawOffset: tk.aimYawOffset ?? 0,
      aimPitchOffset: tk.aimPitchOffset ?? 0,
      smoothness: tk.smoothness,
    });
    cam.focal = sp.focal;
    if (sp.autoZoom) cam.autoZoom = { ...sp.autoZoom };
    cam.roll = sp.roll ?? 0;
    cam.aperture = fstopToBlur(sp.aperture ?? 11);
    cam.fstop = sp.aperture ?? 11;
    cam.autoFocus = true;
    cam.exposure = sp.exposure ?? 0;
    cam.shake = sp.shake ?? 0;
    cam.shakeFreq = sp.shakeFreq ?? 3;
    if (sp.focalTo !== undefined) {
      cam.lensKeys = [
        { id: `${id}_l0`, frame: this.f(s.start), focal: sp.focal, roll: cam.roll, projection: 'perspective', curve: makeCurve('sineInOut') },
        { id: `${id}_l1`, frame: endF, focal: sp.focalTo, roll: cam.roll, projection: 'perspective', curve: makeCurve('sineInOut') },
      ];
    }
    if (sp.focalKeys?.length) {
      cam.lensKeys = sp.focalKeys.map(([t, fmm], i) => ({
        id: `${id}_lk${i}`,
        frame: this.f(t),
        focal: fmm,
        roll: cam.roll,
        projection: 'perspective' as const,
        curve: makeCurve('sineInOut'),
      }));
    }
    if (sp.jolts?.length) {
      const base = sp.shake ?? 0;
      const bf = sp.shakeFreq ?? 3;
      const ks = [{ f: this.f(s.start), v: base, hz: bf }];
      for (const [t, amp, hz] of sp.jolts) {
        ks.push({ f: this.f(t) - 1, v: base, hz: bf }, { f: this.f(t), v: amp, hz }, { f: this.f(t + 0.45), v: base, hz: bf });
      }
      cam.shakeKeys = ks
        .sort((a, b) => a.f - b.f)
        .map((k, i) => ({ id: `${id}_s${i}`, frame: k.f, shake: k.v, shakeFreq: k.hz, curve: makeCurve('sineOut') }));
    }
    if (sp.focusKeys?.length) {
      cam.autoFocus = false;
      cam.focusDist = sp.focusKeys[0][1];
      cam.opticsKeys = sp.focusKeys.map(([t, d], i) => ({
        id: `${id}_f${i}`,
        frame: this.f(t),
        autoFocus: false,
        focusDist: d,
        aperture: cam.aperture,
        motionBlur: 0,
        exposure: cam.exposure,
        curve: makeCurve('sineInOut'),
      }));
    }
    if (sp.exposureKeys?.length) {
      const base = { autoFocus: true, focusDist: cam.focusDist, aperture: cam.aperture, motionBlur: 0 };
      cam.opticsKeys = [
        { id: `${id}_o0`, frame: this.f(s.start), exposure: cam.exposure, ...base, curve: makeCurve('sineInOut') },
        ...sp.exposureKeys.map(([t, ev], i) => ({ id: `${id}_o${i + 1}`, frame: this.f(t), exposure: ev, ...base, curve: makeCurve('sineInOut') })),
      ];
    }
    return cam;
  }

  private transformKey(k: TK): CamTransformKey {
    const common = { id: this.kid('tk'), frame: this.f(k.at), smoothness: k.smooth ?? 0, curve: makeCurve(k.curve ?? 'sineInOut'), followLocal: false };
    if (k.mode === 'point') {
      return { ...common, eye: k.eye, aimMode: 'point', target: k.target, followOffset: [0, 0, 0], actorId: null, actorBone: 'chest' };
    }
    if (k.mode === 'look') {
      return {
        ...common,
        smoothness: k.smooth ?? 0.25,
        eye: k.eye,
        aimMode: 'lookActor',
        target: k.aim ?? [0, 0, 0],
        followOffset: [0, 0, 0],
        actorId: k.actor,
        actorBone: k.bone ?? 'chest',
        aimYawOffset: k.yaw ?? 0,
        aimPitchOffset: k.pitch ?? 0,
      };
    }
    return {
      ...common,
      smoothness: k.smooth ?? 0.4,
      eye: [0, 0, 0],
      aimMode: 'followActor',
      target: k.aim ?? [0, 0, 0],
      followOffset: k.offset,
      ...(k.lag ? { followLag: k.lag } : {}),
      actorId: k.actor,
      actorBone: k.bone ?? 'chest',
      aimYawOffset: k.yaw ?? 0,
      aimPitchOffset: k.pitch ?? 0,
    };
  }
}
