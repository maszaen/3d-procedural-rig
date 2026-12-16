/**
 * simCache.ts — Cache hasil simulasi per frame untuk playback & seek instan.
 *
 * Simulasi aktor + kuda (5 tick × 120 Hz per frame) mahal (±18 ms/frame untuk 14 aktor & 7 kuda). Karena simulasi
 * deterministik (RNG per frame ber-seed, full fidelity), hasil tiap frame bisa direkam SEKALI lalu diputar ulang:
 *  - yang direkam = INPUT tampilan saja (pose rig / pose dunia, wajah, prop tangan untuk aktor; snapshot pose + telemetri
 *    debu untuk kuda), bukan transform tiap mesh → ±10 KB per frame;
 *  - replay menulis ke objek "bayangan" (ghost) lalu memanggil fungsi tampilan yang sama (`view.apply` /
 *    `view.applyWorldPose` / `wardrobe.update` / `model.applyLocomotionWorldIK`) → state simulasi asli TIDAK disentuh,
 *    jadi saat cache habis simulasi lanjut mulus dari frame terjauhnya (tanpa rebuild dari frame 0).
 *  - cache dikosongkan (`invalidate`) setiap input simulasi berubah (key, aktor, kuda, peta, proyek, slow-mo).
 */
import type { WorldPose } from '../sim/worldPose';
import type { StickmanView } from '../sim/view';
import type { Rig } from '../sim/rig';
import type { Locomotion } from '../sim/locomotion';
import type { HorseModel } from '../sim/horseModel';
import type { HorseLocomotion, HorseSnapshot } from '../sim/horseLocomotion';
import type { HorseDustVFX } from '../sim/horseDust';
import type { HandProp } from './scene';

/* ───────── baca/tulis semua angka dalam struktur data (urutan kunci stabil per kelas) ───────── */
type Obj = Record<string, unknown>;
function readNums(o: Obj, out: Float32Array, i: number): number {
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'number') out[i++] = v;
    else if (v && typeof v === 'object') i = readNums(v as Obj, out, i);
  }
  return i;
}
function writeNums(o: Obj, src: Float32Array, i: number): number {
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'number') o[k] = src[i++];
    else if (v && typeof v === 'object') i = writeNums(v as Obj, src, i);
  }
  return i;
}
function countNums(o: Obj): number {
  let n = 0;
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'number') n++;
    else if (v && typeof v === 'object') n += countNums(v as Obj);
  }
  return n;
}
/** Salin struktur (Vector3/Quaternion via clone(), array & objek polos rekursif) dengan urutan kunci yang sama. */
function cloneStruct<T>(o: T): T {
  if (Array.isArray(o)) return o.map((x) => cloneStruct(x)) as unknown as T;
  if (o && typeof o === 'object') {
    const c = (o as { clone?: () => T }).clone;
    if (typeof c === 'function' && ((o as Obj).isVector3 || (o as Obj).isQuaternion)) return c.call(o);
    const out: Obj = {};
    for (const k in o as Obj) {
      const v = (o as Obj)[k];
      if (typeof v !== 'function') out[k] = cloneStruct(v);
    }
    return out as T;
  }
  return o;
}

const PROPS: Array<HandProp | null> = [null, 'apple', 'coin', 'brush'];
const HORSE_FIELDS = [
  'x', 'z', 'groundY', 'heading', 'barrelY', 'bodyPitchDeg', 'bodyRollDeg', 'spineBendDeg', 'neckPitchDeg', 'neckYawDeg',
  'headPitchDeg', 'headYawDeg', 'headRollDeg', 'earPerkDeg', 'tailLiftDeg', 'tailSwishDeg', 'blink', 'stirrupSwingRad',
] as const;
const HORSE_FLOATS = HORSE_FIELDS.length + 16 + 6; // + 4 kuku × 4 + (speed, vx, vz, slide, brake, gallop)
const ACTOR_HEAD = 9; // mode, x, z, heading, groundY, prop, coinFlightS, coinCycle, faceVersion

export interface CacheActorSlot {
  id: string;
  view: StickmanView;
  rig: Rig;
  loco: Locomotion;
  wardrobe?: { update(r: Rig): void };
}
export interface CacheHorseSlot {
  id: string;
  model: HorseModel;
  loco: HorseLocomotion;
  dust: HorseDustVFX;
}

interface ActorPlan {
  poseN: number;
  faceN: number;
  wpN: number;
  ghostRig: { pose: Rig['pose']; face: { p: Rig['face']['p']; version: number } };
  ghostLoco: { x: number; z: number; heading: number; groundS: { value: number } };
  ghostWP: WorldPose;
}

export class SimFrameCache {
  private frames = new Map<number, Float32Array>();
  private key = '';
  private plans: ActorPlan[] = [];
  stride = 0;
  private epoch = 1;
  private lastDustFrame = -1;
  /** batas memori cache (±18 KB/frame untuk 14 aktor + 7 kuda → scene 5 menit ±125 MB) */
  maxBytes = 256 * 1024 * 1024;
  enabled = true;

  /** Frame terakhir yang ter-cache BERSAMBUNG dari frame 0 (−1 = kosong) — untuk indikator timeline. */
  cachedUpTo = -1;

  get isFull() {
    return this.stride > 0 && (this.frames.size + 1) * this.stride * 4 > this.maxBytes;
  }

  invalidate() {
    this.cachedUpTo = -1;
    this.frames.clear();
    this.key = '';
    this.plans = [];
    this.epoch++;
    this.lastDustFrame = -1;
  }

  get size() {
    return this.frames.size;
  }

  private slotKey(actors: CacheActorSlot[], horses: CacheHorseSlot[]) {
    return actors.map((a) => a.id).join(',') + '|' + horses.map((h) => h.id).join(',');
  }

  /** Siapkan tata letak data (sekali per himpunan slot). Gagal (struktur aneh) → cache dimatikan untuk epoch ini. */
  private ensurePlan(actors: CacheActorSlot[], horses: CacheHorseSlot[], sampleWP: WorldPose): boolean {
    const k = this.slotKey(actors, horses);
    if (k === this.key && this.plans.length === actors.length) return true;
    this.frames.clear();
    this.cachedUpTo = -1;
    this.key = k;
    this.plans = [];
    let stride = 0;
    for (const a of actors) {
      const poseN = countNums(a.rig.pose as unknown as Obj);
      const faceN = countNums(a.rig.face.p as unknown as Obj);
      const wpN = countNums(sampleWP as unknown as Obj);
      if (poseN > 4000 || faceN > 400 || wpN > 1000) {
        this.key = '';
        return false;
      }
      this.plans.push({
        poseN,
        faceN,
        wpN,
        ghostRig: { pose: cloneStruct(a.rig.pose), face: { p: cloneStruct(a.rig.face.p), version: 0 } },
        ghostLoco: { x: 0, z: 0, heading: 0, groundS: { value: 0 } },
        ghostWP: cloneStruct(sampleWP),
      });
      stride += ACTOR_HEAD + poseN + faceN + wpN;
    }
    stride += horses.length * HORSE_FLOATS;
    this.stride = stride;
    return true;
  }

  /**
   * Rekam frame `frame` dari state simulasi saat ini.
   * `worldPoseOf(slot)` = pose dunia yang dipakai tampilan (penunggang / ragdoll / baked), atau null bila jalur `view.apply`.
   */
  record(
    frame: number,
    actors: CacheActorSlot[],
    horses: CacheHorseSlot[],
    worldPoseOf: (a: CacheActorSlot) => WorldPose | null,
    sampleWP: WorldPose,
  ) {
    if (!this.enabled || frame < 0) return;
    if ((this.frames.size + 1) * this.stride * 4 > this.maxBytes && !this.frames.has(frame)) return;
    // kuda ragdoll tidak di-cache (tampilan memakai state fisika ragdoll penuh)
    for (const h of horses) if (h.loco.isRagdolling) return;
    if (!this.ensurePlan(actors, horses, sampleWP)) return;
    const buf = this.frames.get(frame) ?? new Float32Array(this.stride);
    let i = 0;
    for (let n = 0; n < actors.length; n++) {
      const a = actors[n];
      const p = this.plans[n];
      const wp = worldPoseOf(a);
      buf[i++] = wp ? 1 : 0;
      buf[i++] = a.loco.x;
      buf[i++] = a.loco.z;
      buf[i++] = a.loco.heading;
      buf[i++] = a.loco.groundS.value;
      buf[i++] = Math.max(0, PROPS.indexOf(a.view.heldProp ?? null));
      buf[i++] = a.view.coinFlightS;
      buf[i++] = a.view.coinCycle;
      buf[i++] = a.rig.face.version;
      i = readNums(a.rig.pose as unknown as Obj, buf, i);
      i = readNums(a.rig.face.p as unknown as Obj, buf, i);
      if (wp) i = readNums(wp as unknown as Obj, buf, i);
      else i += p.wpN;
    }
    for (const h of horses) {
      const s = h.loco.curSnap as unknown as Record<string, number>;
      for (const f of HORSE_FIELDS) buf[i++] = s[f];
      for (let k = 0; k < 4; k++) {
        const hv = h.loco.curSnap.hooves[k];
        buf[i++] = hv.x;
        buf[i++] = hv.y;
        buf[i++] = hv.z;
        buf[i++] = hv.pitchRad;
      }
      const tel = h.loco.getDustTelemetry();
      buf[i++] = h.loco.speed;
      buf[i++] = h.loco.vx;
      buf[i++] = h.loco.vz;
      buf[i++] = tel.slideIntensity;
      buf[i++] = tel.brakeIntensity;
      buf[i++] = tel.gallopIntensity;
    }
    this.frames.set(frame, buf);
    if (frame === this.cachedUpTo + 1) {
      let f = frame;
      while (this.frames.has(f + 1)) f++;
      this.cachedUpTo = f;
    }
  }

  has(frame: number, actors: CacheActorSlot[], horses: CacheHorseSlot[]) {
    return this.enabled && this.frames.has(frame) && this.key === this.slotKey(actors, horses);
  }

  /** Kecepatan kuda tercepat pada frame cache (untuk audio derap). */
  maxHorseSpeed(frame: number, actorCount: number): number {
    const buf = this.frames.get(frame);
    if (!buf) return 0;
    let i = 0;
    for (let n = 0; n < actorCount; n++) i += ACTOR_HEAD + this.plans[n].poseN + this.plans[n].faceN + this.plans[n].wpN;
    let mx = 0;
    while (i + HORSE_FLOATS <= buf.length) {
      mx = Math.max(mx, buf[i + HORSE_FIELDS.length + 16]);
      i += HORSE_FLOATS;
    }
    return mx;
  }

  private hoovesScratch = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, pitchRad: 0 })) as HorseSnapshot['hooves'];
  private snapScratch = {} as Record<string, number>;

  /** Only valid during rendering, after apply(). Never pass the shadow rig to the simulation. */
  displayRig(index: number) {
    return this.plans[index].ghostRig as unknown as Rig;
  }

  /** Terapkan frame cache ke tampilan (tanpa menyentuh state simulasi). */
  apply(frame: number, actors: CacheActorSlot[], horses: CacheHorseSlot[]) {
    const buf = this.frames.get(frame);
    if (!buf) return false;
    let i = 0;
    for (let n = 0; n < actors.length; n++) {
      const a = actors[n];
      const p = this.plans[n];
      const mode = buf[i++];
      const L = p.ghostLoco;
      L.x = buf[i++];
      L.z = buf[i++];
      L.heading = buf[i++];
      L.groundS.value = buf[i++];
      a.view.heldProp = PROPS[buf[i++] | 0] ?? null;
      a.view.coinFlightS = buf[i++];
      a.view.coinCycle = buf[i++];
      // versi wajah negatif & unik per epoch → selalu digambar ulang saat seek (tidak bentrok dengan versi simulasi)
      p.ghostRig.face.version = -(buf[i++] + 1) - this.epoch * 1e6;
      i = writeNums(p.ghostRig.pose as unknown as Obj, buf, i);
      i = writeNums(p.ghostRig.face.p as unknown as Obj, buf, i);
      const rig = this.displayRig(n);
      rig.loco = L as unknown as Locomotion;
      if (mode > 0.5) {
        i = writeNums(p.ghostWP as unknown as Obj, buf, i);
        a.view.applyWorldPose(p.ghostWP, rig, 'idle');
      } else {
        i += p.wpN;
        a.view.apply(L as unknown as Locomotion, rig, 'idle');
      }
      a.wardrobe?.update(rig);
    }
    const S = this.snapScratch;
    const dustStep = this.lastDustFrame >= 0 && frame > this.lastDustFrame ? Math.min(6, frame - this.lastDustFrame) : 0;
    for (const h of horses) {
      for (const f of HORSE_FIELDS) S[f] = buf[i++];
      for (let k = 0; k < 4; k++) {
        const hv = this.hoovesScratch[k];
        hv.x = buf[i++];
        hv.y = buf[i++];
        hv.z = buf[i++];
        hv.pitchRad = buf[i++];
      }
      i++; // speed
      const vx = buf[i++];
      const vz = buf[i++];
      const slide = buf[i++];
      const brake = buf[i++];
      const gallop = buf[i++];
      h.model.applyLocomotionWorldIK({ ...(S as unknown as HorseSnapshot), hoovesWorld: this.hoovesScratch } as never);
      if (dustStep > 0) h.dust.updateFromHorse(dustStep / 24, this.hoovesScratch as never, vx, vz, slide, brake, gallop);
    }
    this.lastDustFrame = frame;
    return true;
  }

  /** Dipakai stage: tandai frame debu terakhir saat simulasi asli yang menggambar. */
  noteLiveFrame(frame: number) {
    this.lastDustFrame = frame;
  }
}

