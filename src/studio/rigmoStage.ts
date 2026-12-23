/**
 * rigmoStage.ts — Penghubung 3D Stage antara `Engine`, `RigmoSession`, `SceneCameraManager3D`, dan Aktor AI.
 *
 * Aturan Kamera Presisi:
 *   1) Mode `Free View` (Spectator): Origin rotasi MURNI berada di mata kamera user sendiri (`engine.cam.flyPos`),
 *      `follow = false`, `freeOrbitPivot = null`, dan scroll mouse TIDAK mengecilkan jarak ke origin semu mana pun!
 *   2) Saat keluar dari `Camera View (0)` -> `Free View`: Posisi & arah pandang Spectator langsung ditempatkan
 *      persis di lokasi kamera aktif tersebut (mundur 0.95m tepat di belakang bodi kamera saat tekan `0`, atau
 *      persis di titik mata kamera saat keluar via rotasi mouse) — TIDAK PERNAH terlempar jauh ke lokasi lain!
 *   3) 3D XYZ Translate Gizmo menggunakan `projectRayOntoAxisLine` (garis-ke-sinar 3D eksak) yang mulus di segala sudut.
 */
import { directWalk, type PathDrive } from './actorPath';
import { OPENING, CROSSING } from '../sim/blackwood/marks';
import { runFilmAnimators, actorVisibility } from '../sim/filmAnimators';
import { filmSetSpec, type FilmSet } from './filmSets';
import { resolveTimelineOverlay, threeDFrameAt } from './filmOverlay';
import * as THREE from 'three';
import { ActionMachine } from '../sim/actionMachine';
import { ASPECTS, Engine, FIXED_DT } from '../sim/engine';
import { HorseDustVFX } from '../sim/horseDust';
import { HorseLocomotion } from '../sim/horseLocomotion';
import { HorseModel } from '../sim/horseModel';
import { HorseMountController } from '../sim/horseRider';
import { Locomotion } from '../sim/locomotion';
import { mulberry32 } from '../sim/mathx';
import { NavSystem, NAV_R } from '../sim/nav';
import { sampleBakedClip, unpackWorldPose } from '../sim/ragdollBaker';
import { Rig, type LimbName } from '../sim/rig';
import { COIN_APEX, StickmanView } from '../sim/view';
import { MAP_INFO, navBoundsForSpec } from '../sim/world';
import { copyWorldPose, createWorldPose, writeWorldPoseToRig, type WorldPose } from '../sim/worldPose';
import {
  projectRayOntoAxisLine,
  SceneCameraManager3D,
  type GizmoAxis,
} from './cameraEntity';
import { rateAt, warpsOf } from './timeWarp';
import { evaluateActiveShot, setFocusCandidates, setPartLocator, type ActorPoseSample, type EvaluatedCameraPose } from './cameraEval';
import type { Sound } from './cast';
import { findLook, lookSignature } from './castAssets';
import { DEFAULT_HORSE_HAIR, DEFAULT_HORSE_TACK } from '../sim/horseCustomization';
import { FilmRenderJob, type FilmRenderOptions, type AudioSnapshot } from './filmRender';
import { CinemaAudioEngine, type PreviewClip } from './cinemaAudio';
import { cameraWindBuffer } from './cameraWind';
import { HorseLabStage3D, HorseLabStore } from './horseLab/horseLabStage3D';
import { JointLabStore } from './jointLab/jointLabCases';
import { JointLabStage3D } from './jointLab/jointLabStage3D';
import { disposeTree, Wardrobe } from './models';
import { SimFrameCache, type CacheActorSlot } from './simCache';
import { AnimEditor } from './anim/animEditor';
import { HORSE_FLOATS, HORSE_RAG_FLOATS, IDENTITY_XF, packHorse, packHorseRag, packHuman, reduceScalarKeys, sampleBase, TakeRecorder, unpackHuman, xfHuman, type PlacedTake, type TakeClip, type TakeXf } from './anim/takes';
import { ROUTE_LENGTH } from '../sim/railway';
import { bodyYawQuat, trainKeyedS, unwrapLaps, horseBodyMatrix, horseBodyState, isRiding, mirrorPackedHuman, TRAIN_CH, TRAIN_ID, type HorseBodyState, type HorseIKParams } from './anim/animRig';
import { CARS, carPose, DECK, trainFilm } from '../sim/train';
import { rigmoId } from './rigmoFormat';
import type { RigmoSession, SceneRecHorseStart, SceneRecSubject, StudioModeId } from './rigmoSession';
import {
  actorAt,
  FPS,
  lineFrames,
  type Acting,
  type Actor,
  type DismountKey,
  type Film,
  type HorseActionKey,
  type HorseActor,
  type HorseMoveKey,
  type JumpKey,
  type Line,
  type MountKey,
  type Move,
  type PoseKey,
  type RagdollKey,
  type V3,
} from './scene';

const rad = Math.PI / 180;
/**
 * Mode film: seek/render mensimulasikan setiap frame dengan fidelitas penuh (IK penunggang, rig, debu, riwayat posisi)
 * sehingga frame hasil seek identik dengan frame saat diputar berurutan (tanpa jalan pintas fast-seek).
 */
const FILM_FULL_FIDELITY = true;
const LIMBS: LimbName[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'];

/** Lama alami gestur sesaat (detik) sebelum lengan dilepas otomatis. */
/**
 * Bagian sangat kecil (mata, kancing, cincin, tali, gesper; radius < 7 cm) tidak ikut menggambar bayangan:
 * dengan shadow map 2048 px untuk area 60 m (±3 cm/texel) bayangannya praktis tak terlihat, padahal tiap
 * bagian = 1 draw call ekstra di pass bayangan. Tetap tampil & tetap MENERIMA bayangan.
 */
function pruneTinyShadowCasters(root: THREE.Object3D, minRadius = 0.07) {
  root.updateMatrixWorld(true);
  const sc = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow) return;
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    sc.setFromMatrixScale(m.matrixWorld);
    const r = (g.boundingSphere?.radius ?? 1) * Math.max(Math.abs(sc.x), Math.abs(sc.y), Math.abs(sc.z));
    if (r < minRadius) m.castShadow = false;
  });
}

const MOMENTARY_POSE_SEC: Partial<Record<Acting['pose'], number>> = {
  point: 1.8,
  wave: 2.4,
  shockBack: 1.1,
  cheer: 2.6,
  shrug: 1.3,
  tip: 1.4,
};
const MOBILE_POSES = new Set<Acting['pose']>(['wave', 'point', 'handsUp', 'hold', 'lantern', 'badge', 'draw', 'sneak', 'aim', 'aimFwd', 'doorPull', 'eat', 'coin', 'feed']);

function applyRigActing(
  slot: StageActorSlot,
  allSlots: Iterable<StageActorSlot>,
  frameNum: number,
  atSec: number,
  exprChanged: boolean
) {
  const r = slot.rig;
  const l = slot.loco;
  // Gestur sesaat (menunjuk, melambai, kaget, …) dilepas otomatis setelah durasi alaminya: lengan turun pelan ke sisi
  // badan, kepala & ekspresi tetap. Pose tahan (hold/aim/fold/sneak/…) bertahan sampai key berikutnya.
  const rawP = slot.curActing;
  const elapsed0 = Math.max(0, (frameNum - slot.poseStartFrame) / FPS);
  const life = MOMENTARY_POSE_SEC[rawP.pose];
  const expired = life !== undefined && elapsed0 > life;
  const p: Acting = expired ? { ...rawP, pose: 'idle', left: 0, right: 0 } : rawP;
  // naik ke pose ±0.42 s (antisipasi manusia), turun setelah gestur selesai ±0.7 s
  const blend = expired ? 0.7 : 0.42;
  // Pose `sneak` = jongkok mengendap prosedural (panggul turun + dada condong); pose lain berdiri kembali.
  l.crouchTarget =
    p.pose === 'sneak' || (p.pose === 'whisper' && l.crouchS > 0.5)
      ? 1 // isyarat diam sambil tetap merunduk
      : p.pose === 'doorPull'
        ? 0.32 // kuda-kuda menarik: lutut menekuk, badan condong ke belakang tumpuan
        : p.pose === 'hoof'
          ? 0.95 // jongkok di samping kaki kuda
          : 0;
  l.crouchDepth = p.pose === 'hoof' ? 0.52 : 0.32;
  // `squat` = jongkok LOGIC PLAYTEST (tombol C): stance crouch Locomotion — panggul turun & mundur, badan condong,
  // kaki staggered, lengan prosedural; setelah ±0,8 s diam tangan bertumpu di lutut (`crouchRest`). Transisi ±0,35 s.
  if (p.pose === 'squat') l.stance = 'crouch';
  else if (l.stance === 'crouch') l.stance = 'stand';
  // duduk di dudukan setinggi `seat` m (panggul turun & mundur; telapak kaki di depan)
  l.seatH = p.seat ?? 0;
  l.seatLean = p.pose === 'doze' ? 0.06 : 0.3;
  // barang di tangan kanan
  slot.view.heldProp = p.prop ?? null;

  if (exprChanged) {
    r.face.setExpression(p.expression, 1, atSec);
  }

  // Saat aktor sedang berjalan/berlari aktif, lepaskan pose lengan statis (`idle`/`talk`/`fold`/`hips`)
  // agar ayunan tangan kontralateral alami dari sistem lokomosi 100% bekerja mulus (TIDAK kaku seperti robot!).
  const isMovingFast = l.speed > 0.32;
  if (isMovingFast && !MOBILE_POSES.has(p.pose) && !p.overrides) {
    r.clearLimb('leftArm', 0.24);
    r.clearLimb('rightArm', 0.24);
    r.clearLimb('leftLeg', 0.2);
    r.clearLimb('rightLeg', 0.2);
    if (!p.head) r.clearHead(0.25);
    return;
  }

  // Cek apakah aktor ini sedang berbicara pada frame ini (untuk ritme gestur bicara hidup!)
  const isSpeakingNow = slot.lines.some((ln) => frameNum >= ln.frame && frameNum < ln.frame + lineFrames(ln.text, ln.voice?.duration ?? ln.dur));
  r.face.mumble = p.pose === 'talk' && !isSpeakingNow ? 1 : 0;
  const phaseSeed = slot.id.charCodeAt(0) * 1.37 + (slot.id.charCodeAt(1) || 0) * 0.73;
  const breath = Math.sin(atSec * 1.9 + phaseSeed);
  const talkWaveA = Math.sin(atSec * 6.4 + phaseSeed);
  const talkWaveB = Math.cos(atSec * 4.3 + phaseSeed * 0.7);
  const poseElapsed = Math.max(0, (frameNum - slot.poseStartFrame) / FPS);

  // An explicit IK target wins. Setting the gesture first would restart the
  // rig's arm crossfade twice per tick, so a grip never settles on its target.
  const arm = (name: LimbName, pitch: number, abduct = 12, flex = 20, bTime = blend) =>
    !p.overrides?.[name] && r.setLimb(name, { pitch, abduct, flex, blendTime: bTime });
  const hand = (name: LimbName, x: number, y: number, z: number, bTime = blend) =>
    !p.overrides?.[name] && r.setLimb(name, { target: [x, y, z], space: 'body', blendTime: bTime });
  const handWorld = (name: LimbName, wx: number, wy: number, wz: number, bTime = 0.16) =>
    !p.overrides?.[name] && r.setLimb(name, { target: [wx, wy, wz], space: 'world', blendTime: bTime });

  r.clearLimb('leftLeg', blend);
  r.clearLimb('rightLeg', blend);
  if (!p.left) r.clearLimb('leftArm', blend);
  if (!p.right) r.clearLimb('rightArm', blend);
  if (p.left) arm('leftArm', p.left);
  if (p.right) arm('rightArm', p.right);

  let autoHeadHandled = false;

  switch (p.pose) {
    case 'idle':
      if (isSpeakingNow && !p.left && !p.right) {
        if (Math.abs(l.yawRate) > 1.0 || l.speed > 0.12) {
          // sedang berbalik / melangkah sambil bicara → lengan ikut gerak tubuh (bukan gestur yang terangkat ke depan)
          r.clearLimb('leftArm', 0.24);
          r.clearLimb('rightArm', 0.24);
        } else {
          // Saat bicara dalam keadaan santai, tangan sedikit hidup mengikuti intonasi kalimat (tidak mematung!)
          arm('rightArm', 18 + 9 * talkWaveA, 11 + 3 * talkWaveB, 52 + 10 * talkWaveB, 0.22);
          arm('leftArm', 8 - 5 * talkWaveB, 10, 28 + 6 * talkWaveA, 0.24);
        }
      }
      break;
    case 'wave': {
      const waveOsc = Math.sin(atSec * 9.5) * 16;
      arm('rightArm', 148 + p.right, 26 + waveOsc, 36 - waveOsc * 0.4, 0.14);
      break;
    }
    case 'point':
      // saat duduk badan condong ke depan → kompensasi agar lengan tetap lurus setinggi bahu (menunjuk, bukan meraih ke bawah)
      arm('rightArm', 84 + p.right + (l.seatH > 0 ? 22 : 0) + 2.5 * breath, 13, 9);
      break;
    case 'listen':
      arm('leftArm', 32 + p.left, 16, 101 + 2 * breath);
      break;
    case 'cheer': {
      const pump = Math.sin(atSec * 8.0) * 10;
      arm('leftArm', 146 + p.left + pump, 26, 22, 0.16);
      arm('rightArm', 154 + p.right - pump, 26, 22, 0.16);
      break;
    }
    case 'fold':
      arm('leftArm', 36 + p.left, 5, 98 + 1.5 * breath);
      arm('rightArm', 38 + p.right, 5, 98 + 1.5 * breath);
      break;
    case 'hips':
      hand('leftArm', 0.2, 0.93 + 0.006 * breath, 0.01);
      hand('rightArm', -0.2, 0.93 + 0.006 * breath, 0.01);
      break;
    case 'aim':
    case 'aimFwd':
      hand('rightArm', -0.12, 1.38, 0.62);
      break;
    case 'draw':
      hand('rightArm', -0.21, 0.84 + 0.008 * breath, 0.08);
      arm('leftArm', 14, 16, 28);
      break;
    case 'tip':
      hand('rightArm', -0.15, 1.68, 0.17);
      break;
    case 'talk': {
      const emph = isSpeakingNow ? 1 : 0.35;
      arm('rightArm', 30 + p.right + 12 * emph * talkWaveA, 12 + 5 * emph * talkWaveB, 70 + 12 * emph * talkWaveB, 0.18);
      arm('leftArm', 18 + p.left - 8 * emph * talkWaveB, 11 + 4 * emph * talkWaveA, 46 + 10 * emph * talkWaveA, 0.2);
      break;
    }
    case 'shrug':
      arm('leftArm', 20 + 3 * breath, 42, 84);
      arm('rightArm', 20 + 3 * breath, 42, 84);
      break;
    case 'handsUp':
      hand('leftArm', 0.35, 1.72 + 0.012 * breath, 0.06);
      hand('rightArm', -0.35, 1.72 + 0.012 * breath, 0.06);
      break;
    case 'hold':
      hand('leftArm', 0.11, 1.06 + 0.008 * breath, 0.27);
      hand('rightArm', -0.11, 1.06 + 0.008 * breath, 0.27);
      break;
    case 'sneak':
      // tas didekap rapat di dada saat badan merunduk
      hand('leftArm', 0.1, 0.82 + 0.006 * breath, 0.24);
      hand('rightArm', -0.1, 0.82 + 0.006 * breath, 0.24);
      break;
    case 'handshake': {
      // Jabat tangan 2 karakter interaktif di ruang dunia nyata + ayunan genggaman 3x alami!
      let partner: StageActorSlot | null = null;
      let bestD = 2.5;
      for (const other of allSlots) {
        if (other.id === slot.id) continue;
        const d = Math.hypot(other.loco.x - l.x, other.loco.z - l.z);
        if (d < bestD) {
          bestD = d;
          partner = other;
        }
      }
      const pump = 0.042 * Math.sin(poseElapsed * 12.5) * Math.exp(-poseElapsed * 0.95);
      if (partner) {
        const mx = 0.5 * (l.x + partner.loco.x);
        const mz = 0.5 * (l.z + partner.loco.z);
        const my = 0.5 * (l.groundS.value + partner.loco.groundS.value) + 1.01 + pump;
        // Geser sedikit ke titik temu genggaman tangan kanan kedua karakter
        const reachX = l.x + (mx - l.x) * 0.94;
        const reachZ = l.z + (mz - l.z) * 0.94;
        handWorld('rightArm', reachX, my, reachZ, 0.15);
        arm('leftArm', 10, 11, 24);
        if (!p.head && !p.overrides?.head) {
          r.setHead({
            lookAt: [partner.loco.x, partner.loco.groundS.value + 1.56, partner.loco.z],
            weight: 0.88,
            blendTime: 0.22,
          });
          autoHeadHandled = true;
        }
      } else {
        hand('rightArm', -0.05, 1.02 + pump, 0.42, 0.16);
      }
      break;
    }
    case 'inspect': {
      // Membungkuk alami memeriksa bukti/jejak di lantai atau meja dengan lirikan mata mencari petunjuk
      const scan = Math.sin(atSec * 2.3 + phaseSeed) * 8;
      hand('rightArm', -0.08 + 0.03 * Math.sin(atSec * 2.3), 0.76, 0.34, 0.22);
      hand('leftArm', 0.18, 0.92, 0.08, 0.24);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: -27, yaw: scan, roll: -3, blendTime: 0.24 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'lantern': {
      const sway = Math.sin(atSec * 2.6 + phaseSeed) * 0.014;
      hand('rightArm', -0.19 + sway, 1.46 + 0.01 * breath, 0.31, 0.2);
      break;
    }
    case 'whisper': {
      hand('leftArm', 0.085, 1.49, 0.19, 0.2);
      arm('rightArm', 16, 12, 36, 0.24);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: -5, yaw: p.head || 8, roll: 6, blendTime: 0.22 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'shockBack': {
      const tremble = Math.sin(poseElapsed * 22) * Math.exp(-poseElapsed * 2.2) * 0.016;
      hand('leftArm', 0.22, 1.33 + tremble, 0.22, 0.14);
      hand('rightArm', -0.22, 1.33 - tremble, 0.22, 0.14);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: 6, yaw: 0, roll: -4, blendTime: 0.16 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'doorPull': {
      // dua tangan mencengkeram tepi depan daun pintu (titik dunia dari stage), atas & bawah, kepala menatap pegangan
      const g = slot.grip;
      if (g) {
        handWorld('rightArm', g[0], g[1] + 1.22, g[2], 0.22);
        handWorld('leftArm', g[0], g[1] + 0.94, g[2], 0.22);
        if (!p.overrides?.head) {
          r.setHead({ lookAt: [g[0], g[1] + 1.1, g[2]], weight: 0.75, blendTime: 0.25 });
          autoHeadHandled = true;
        }
      } else {
        hand('leftArm', 0.14, 1.12, 0.42);
        hand('rightArm', -0.14, 1.32, 0.42);
      }
      break;
    }
    case 'badge': {
      hand('rightArm', -0.05, 1.24 + 0.008 * breath, 0.36, 0.2);
      arm('leftArm', 14, 12, 30, 0.24);
      break;
    }
    case 'eat': {
      // gigit ±tiap 7 s: angkat ke mulut (0.0–1.3 s), lalu turun santai sambil mengunyah
      const cyc = (poseElapsed + phaseSeed) % 7.0;
      // tidak menggigit saat bicara atau 0.8 s sebelum baris dialognya dimulai (orang tidak makan sambil ngomong)
      const speakingSoon = slot.lines.some(
        (ln) => frameNum >= ln.frame - Math.round(0.8 * FPS) && frameNum < ln.frame + lineFrames(ln.text, ln.voice?.duration ?? ln.dur),
      );
      const biting = cyc < 1.3 && !speakingSoon;
      const seatY = (l.seatH > 0 ? -0.42 : 0);
      // tangan berhenti di depan dagu; apel (di atas kepalan) menempel di mulut — bukan masuk ke dalam kepala
      if (biting) hand('rightArm', -0.09, 1.36 + seatY, 0.24, 0.32);
      else hand('rightArm', -0.2, 1.0 + seatY + 0.006 * breath, 0.2, 0.45);
      if (!isSpeakingNow) r.face.mumble = cyc > 1.0 && cyc < 3.6 ? 0.55 : 0;
      break;
    }
    case 'coin': {
      // koin dijentik, TERBANG lepas dari tangan sambil berputar, lalu ditangkap — tiap ±2.4 s
      const COIN_T = 2 * Math.sqrt((2 * COIN_APEX) / 9.81); // lama terbang balistik dari tinggi puncak
      const cycAbs = poseElapsed + phaseSeed;
      const cyc = cycAbs % 2.4;
      slot.view.coinCycle = Math.floor(cycAbs / 2.4);
      slot.view.coinFlightS = cyc < COIN_T ? cyc / COIN_T : -1;
      // jentik: tangan terangkat cepat saat melepas; tangkap: tangan sedikit turun menahan koin yang jatuh
      const flick = cyc < 0.07 ? 0.035 * (cyc / 0.07) : cyc < 0.2 ? 0.035 * (1 - (cyc - 0.07) / 0.13) : 0;
      const dip = cyc >= COIN_T - 0.04 && cyc < COIN_T + 0.22 ? -0.022 * Math.sin((Math.PI * (cyc - COIN_T + 0.04)) / 0.26) : 0;
      const seatY = (l.seatH > 0 ? -0.42 : 0);
      if (l.seatH > 0) hand('rightArm', -0.12, l.seatH + 0.1 + flick + dip, 0.38, 0.12); // lengan bawah di paha, koin dimainkan di depan lutut
      else hand('rightArm', -0.17, 1.02 + seatY + flick + dip, 0.27, 0.12);
      break;
    }
    case 'brush': {
      // sapuan panjang searah bulu di sisi badan kuda (depan → belakang), tangan kiri bertumpu
      const stroke = Math.sin(atSec * 2.4 + phaseSeed);
      hand('rightArm', -0.1 + 0.05 * stroke, 1.2 + 0.05 * Math.cos(atSec * 2.4 + phaseSeed), 0.46, 0.18);
      hand('leftArm', 0.22, 1.28, 0.45, 0.35);
      break;
    }
    case 'hoof': {
      const g = slot.grip;
      if (g) {
        handWorld('rightArm', g[0], g[1] + 0.32, g[2], 0.3);
        handWorld('leftArm', g[0], g[1] + 0.5, g[2], 0.3);
        if (!p.head && !p.pitch && !p.overrides?.head) {
          r.setHead({ lookAt: [g[0], g[1] + 0.3, g[2]], weight: 0.8, blendTime: 0.3 });
          autoHeadHandled = true;
        }
      } else {
        hand('rightArm', -0.08, 0.5, 0.42);
        hand('leftArm', 0.1, 0.62, 0.42);
      }
      break;
    }
    case 'squat':
      // lengan dari rig prosedural jongkok playtest (tidak ditimpa)
      break;
    case 'doze': {
      // tangan bertaut di perut, napas pelan
      const yB = (l.seatH > 0 ? l.seatH + 0.26 : 1.0) + 0.01 * breath;
      const zB = l.seatH > 0 ? 0.0 : 0.15;
      hand('leftArm', 0.05, yB, zB + 0.05, 0.6);
      hand('rightArm', -0.04, yB + 0.025, zB + 0.06, 0.6);
      break;
    }
    case 'feed': {
      const g = slot.grip;
      if (g) handWorld('rightArm', g[0], g[1], g[2], 0.45);
      else hand('rightArm', -0.08, 1.2, 0.55);
      break;
    }
  }

  // duduk santai di dudukan tanpa sandaran: badan condong, siku bertumpu di paha, tangan di depan lutut.
  // Saat bicara satu tangan (kanan) hidup mengikuti intonasi; tangan kiri tetap bertumpu.
  if (l.sitS > 0.5 && l.seatH > 0 && (p.pose === 'idle' || p.pose === 'talk' || p.pose === 'coin')) {
    const restY = l.seatH + 0.02;
    const restZ = 0.36;
    hand('leftArm', 0.1, restY + 0.004 * breath, restZ, 0.5);
    if (p.pose !== 'coin') {
      if (isSpeakingNow) hand('rightArm', -0.17 + 0.04 * talkWaveB, restY + 0.3 + 0.07 * talkWaveA, restZ + 0.06 + 0.03 * talkWaveB, 0.3);
      else hand('rightArm', -0.1, restY + 0.004 * breath, restZ, 0.5);
    }
  }

  // duduk: telapak kaki menapak di depan dudukan, lutut menekuk
  if (l.sitS > 0.02 && l.seatH > 0) {
    const fwd = p.pose === 'doze' ? 0.5 : 0.34;
    r.setLimb(l.legs[0].side > 0 ? 'leftLeg' : 'rightLeg', { target: [0.15, 0, fwd], space: 'body', blendTime: 0.6, footPitch: 0 });
    r.setLimb(l.legs[0].side > 0 ? 'rightLeg' : 'leftLeg', { target: [-0.13, 0, fwd + 0.04], space: 'body', blendTime: 0.6, footPitch: 0 });
  }

  if (p.head || p.pitch) {
    r.setHead({ yaw: p.head + (isSpeakingNow ? 2.5 * talkWaveB : 0), pitch: (p.pitch ?? 0) + (isSpeakingNow ? -2 * Math.abs(talkWaveA) : 0), blendTime: Math.max(blend, 0.5) });
  } else if (!autoHeadHandled && !p.overrides?.head) {
    // Kontak mata otomatis alami: saat ada lawan bicara sedang mengucapkan dialog di dekatnya (<= 6.5m), tolehkan pandangan secara halus!
    let activeSpeaker: StageActorSlot | null = null;
    let bestSpkDist = 6.5;
    for (const other of allSlots) {
      if (other.id === slot.id) continue;
      const speaking = other.lines.some((ln) => frameNum >= ln.frame && frameNum < ln.frame + lineFrames(ln.text, ln.voice?.duration ?? ln.dur));
      if (!speaking) continue;
      const d = Math.hypot(other.loco.x - l.x, other.loco.z - l.z);
      if (d < bestSpkDist) {
        bestSpkDist = d;
        activeSpeaker = other;
      }
    }
    if (activeSpeaker && l.speed < 0.25) {
      r.setHead({
        lookAt: [activeSpeaker.loco.x, activeSpeaker.loco.groundS.value + 1.56, activeSpeaker.loco.z],
        weight: 0.62,
        blendTime: 0.3,
      });
    } else if (isSpeakingNow) {
      // pembicara menatap lawan bicaranya (tokoh terdekat ≤ 4.5 m), bukan menatap kosong — eyeline konsisten untuk shot-reverse-shot
      let listener: StageActorSlot | null = null;
      let bestL = 4.5;
      for (const other of allSlots) {
        if (other.id === slot.id) continue;
        const d = Math.hypot(other.loco.x - l.x, other.loco.z - l.z);
        if (d < bestL) {
          bestL = d;
          listener = other;
        }
      }
      if (listener && l.speed < 0.25) {
        r.setHead({
          lookAt: [listener.loco.x, listener.loco.groundS.value + 1.4 + 0.06 * talkWaveA, listener.loco.z],
          weight: 0.7,
          blendTime: 0.35,
        });
      } else {
        r.setHead({ yaw: 3 * talkWaveA, pitch: -2.2 * Math.abs(talkWaveB), blendTime: 0.24 });
      }
    } else {
      r.clearHead(0.32);
    }
  }

  if (p.overrides) {
    for (const name of LIMBS) {
      if (p.overrides[name]) r.setLimb(name, { blendTime: blend, ...p.overrides[name]! });
    }
    if (p.overrides.head) r.setHead({ blendTime: blend, ...p.overrides.head });
  }
}

interface StageActorSlot {
  id: string;
  spec: Actor;
  wardrobe?: Wardrobe;
  /** tanda tampilan aset (kostum dibangun ulang bila asetnya diubah) */
  lookSig?: string;
  loco: Locomotion;
  rig: Rig;
  actions: ActionMachine;
  view: StickmanView;
  scale: number;
  frame: number;
  signature: string;
  curActing: Acting;
  /** Titik pegangan dunia [x, lantai, z] untuk pose `doorPull` (tepi depan daun pintu geser terdekat). */
  grip?: [number, number, number] | null;
  /** Kuda yang sedang disuapi (kepalanya menjulur ke tangan aktor). */
  feedHorse?: StageHorseSlot | null;
  poseStartFrame: number;
  targetHeadingRad: number | null;
  moves: Move[];
  poses: PoseKey[];
  lines: Line[];
  jumps: JumpKey[];
  ragdolls: RagdollKey[];
  mounts: MountKey[];
  dismounts: DismountKey[];
  commands: Map<number, Move>;
  drive?: PathDrive;
  gestures: Map<number, Acting>;
  jumpMap: Map<number, JumpKey>;
  ragdollMap: Map<number, RagdollKey>;
  mountMap: Map<number, MountKey>;
  dismountMap: Map<number, DismountKey>;
}

interface StageHorseSlot {
  id: string;
  spec: HorseActor;
  loco: HorseLocomotion;
  model: HorseModel;
  mountCtrl: HorseMountController;
  dust: HorseDustVFX;
  riderId: string | null;
  activeDirectMove: HorseMoveKey | null;
  frame: number;
  signature: string;
  moves: HorseMoveKey[];
  actions: HorseActionKey[];
  moveMap: Map<number, HorseMoveKey>;
  actionMap: Map<number, HorseActionKey>;
}

function hashStageSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

// Tema dan visibilitas figuran dapat berubah tanpa membangun ulang medan.
function mapGeomHash(m: RigmoSession['file']['map']) {
  const { theme: _theme, townExtras: _extras, ...geometry } = m;
  return JSON.stringify(geometry);
}

/** Progres pace kuda engine untuk tiap pilihan gait awal rekam (tabel gait `Engine.applyManual`). */
const HORSE_START_PACE: Record<Exclude<SceneRecHorseStart, 'scene' | 'stop'>, number> = {
  walk: 0.1,
  trot: 0.22,
  canter: 0.57,
  gallop: 0.86,
};

export class RigmoStage {
  readonly camManager: SceneCameraManager3D;
  /** Editor animasi aktor buatan user (control rig + gizmo sendi). */
  readonly animEditor: AnimEditor;
  /** Perekam take di Playtest (F9). */
  readonly takeRecorder = new TakeRecorder();
  readonly jointLabStore: JointLabStore;
  readonly jointLabStage: JointLabStage3D;
  readonly horseLabStore: HorseLabStore;
  readonly horseLabStage: HorseLabStage3D;
  readonly cinemaAudio = new CinemaAudioEngine();
  lastEvaluatedShot: EvaluatedCameraPose | null = null;
  /** Bila aktif (`Rendered` shading sphere di header viewport), PostFX DoF juga dipratinjau penuh. */
  previewPostFxInFree = false;
  /** Mode shading viewport ala Blender (hanya tampilan, tidak mengubah scene). Render film selalu 'rendered'. */
  viewportShading: 'wire' | 'solid' | 'material' | 'rendered' = 'material';

  private slots = new Map<string, StageActorSlot>();
  /** Set film proyek aktif (lihat filmSets.ts), dibangun sekali per dunia. */
  private filmSet?: { id: string; root: THREE.Group; set: FilmSet };
  private horseSlots = new Map<string, StageHorseSlot>();
  /** Riwayat posisi aktual per frame integer untuk setiap aktor manusia & kuda agar Steadicam smoothing & Follow Object 100% stabil bebas goyang! */
  private actorHistory = new Map<string, ActorPoseSample[]>();
  /** Cache hasil simulasi per frame (playback/seek instan); dikosongkan tiap input simulasi berubah. */
  readonly simCache = new SimFrameCache();
  /** Frame yang sedang ditampilkan dari cache (−1 = tampilan dari simulasi langsung). */
  private replayFrame = -1;
  private warpKey = '';
  /** Pengisian cache di latar (saat idle) sedang berjalan → efek visual simulasi (debu) dilewati. */
  private bgFilling = false;
  private lastInputAt = 0;
  private lastCacheNotify = 0;
  private sharedStageNav: NavSystem | null = null;
  private raycaster = new THREE.Raycaster();
  private scratchPose = createWorldPose();
  private prevSoundFrame = -1;
  private prevMapHash = '';
  private prevProjectId = '';
  private prevStudioMode: StudioModeId = 'animate';

  private activeGizmoDrag: {
    axis: GizmoAxis;
    cameraId: string;
    targetMode: 'eye' | 'target';
    axisOrigin: THREE.Vector3;
    axisDir: THREE.Vector3;
    startScalar: number;
    startPlanePt: THREE.Vector3;
    freePlane: THREE.Plane;
    startValue: V3;
    followLocal: boolean;
    actorHeadingRad: number;
  } | null = null;

  private lockedViewDrag: 'none' | 'orbit' = 'none';

  constructor(
    readonly engine: Engine,
    readonly session: RigmoSession
  ) {
    this.camManager = new SceneCameraManager3D(engine.scene);
    this.animEditor = new AnimEditor(session, engine.scene, () => engine.terrain, (id) => this.movePair(id));
    session.animClamp = (id, v) => this.animEditor.clampJointValues(id, v);
    this.animEditor.heightAt = (x, z, refY) => this.engine.terrain.heightAt(x, z, refY);
    this.jointLabStore = new JointLabStore();
    this.jointLabStage = new JointLabStage3D(engine, this.jointLabStore);
    this.horseLabStore = new HorseLabStore();
    this.horseLabStage = new HorseLabStage3D(engine, this.horseLabStore);
    session.actorLocator = this.locateActor;
    // target kamera ke mesh mana pun (eyedropper) + kandidat Smart Focus + label bagian
    setPartLocator((id, part, frame, root) => this.locatePart(id, part, frame, root));
    setFocusCandidates(() => [
      ...this.session.project.aiStage.actors.map((a): [string, number] => [a.id, 1.53]),
      ...(this.session.project.aiStage.horses ?? []).map((h): [string, number] => [h.id, 1.3]),
    ]);
    session.partLabeler = (id, part) => this.partLabel(id, part);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.session.pickMode) this.session.setPickMode(null);
    });
    // input user → jeda pengisian cache latar sebentar agar edit tetap responsif
    const markInput = () => {
      this.lastInputAt = performance.now();
    };
    window.addEventListener('pointerdown', markInput, true);
    window.addEventListener('keydown', markInput, true);
    // Spectator Positioning: W/A/S/D gerak, Space naik, Alt turun, Shift cepat (Q/E cadangan turun/naik).
    // Diabaikan saat mengetik di kolom input. Ctrl/Cmd TIDAK dipakai untuk gerak → Ctrl+Z / Ctrl+S dll. tetap normal.
    const specKey = (e: KeyboardEvent, down: boolean) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      if (down && (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && (t as HTMLInputElement).type !== 'range' && (t as HTMLInputElement).type !== 'checkbox'))) return;
      const k = e.key === 'Shift' ? 'shift' : e.key === 'Alt' ? 'alt' : e.key === ' ' ? 'space' : e.key.toLowerCase();
      const spec = this.session.spectatorPositioning;
      // Alt sendirian di Chrome/Windows memfokuskan menu browser; Space menggulir halaman → blok selama spectator aktif
      if (spec && (k === 'alt' || (k === 'space' && !e.ctrlKey && !e.metaKey))) e.preventDefault();
      if (k.length !== 1 ? k !== 'shift' && k !== 'alt' && k !== 'space' : !'wasdqe'.includes(k)) return;
      // pintasan Ctrl/Cmd (Ctrl+Z, Ctrl+S, …) tidak menggerakkan kamera
      if (down && (e.ctrlKey || e.metaKey)) {
        this.specKeys.clear();
        return;
      }
      if (down) this.specKeys.add(k);
      else this.specKeys.delete(k);
    };
    window.addEventListener('keydown', (e) => specKey(e, true), true);
    window.addEventListener('keyup', (e) => specKey(e, false), true);
    window.addEventListener('blur', () => this.specKeys.clear());
    window.addEventListener('wheel', markInput, { capture: true, passive: true });
    window.addEventListener('pointermove', (e) => {
      if (e.buttons) markInput();
    }, true);


    session.onExitViewfinderToFree = (stepBack) => {
      this.placeSpectatorAtActiveCamera(stepBack);
    };

    session.onMapReloadNeeded = (file) => {
      this.clearStageActors();
      this.sharedStageNav = null;
      this.engine.loadMapSpec(file.map);
      this.prevMapHash = mapGeomHash(file.map);
      if (this.session.studioMode === 'playtest') {
        const sp = file.map.spawn;
        this.engine.cam.freeOrbitPivot = null;
        if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
          this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
          if (this.engine.settings.follow) {
            this.engine.applyCameraPreset(
              this.engine.settings.cameraPreset,
              (sp.headingDeg * Math.PI) / 180 + Math.PI
            );
          }
        }
        this.engine.schedulePersist();
      } else if (this.session.studioMode === 'jointlab') {
        this.jointLabStage.focusCameraOnCharacterNow();
      } else if (this.session.studioMode === 'horselab') {
        this.horseLabStage.applyCameraPresetNow();
      } else {
        this.restoreWorkCameraFromProject();
      }
      this.camManager.invalidatePaths();
    };

    if (session.studioMode === 'jointlab' && session.file.map.base !== 'arena') {
      const prevTheme = session.file.map.theme;
      session.loadBuiltinPack('arena');
      if (session.file.map.theme !== prevTheme) {
        session.setMapTheme(prevTheme);
      }
    } else if (
      (session.studioMode === 'horselab' || session.studioMode === 'playtest') &&
      session.file.map.theme !== 'light'
    ) {
      session.file.map.theme = 'light';
    }

    // peta dimuat BERTAHAP: UI tampil dulu, viewport menampilkan loader berprogres sampai peta siap
    void this.engine.loadMapSpecAsync(session.file.map, () => this.camManager.invalidatePaths());
    this.prevMapHash = mapGeomHash(session.file.map);
    this.prevProjectId = session.project.id;
    this.prevStudioMode = session.studioMode;
    if (session.studioMode === 'playtest') {
      this.engine.cam.freeOrbitPivot = null;
      if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
        const sp = session.file.map.spawn;
        this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
        if (this.engine.settings.follow) {
          this.engine.applyCameraPreset(
            this.engine.settings.cameraPreset,
            (sp.headingDeg * Math.PI) / 180 + Math.PI
          );
        }
      }
    } else if (session.studioMode === 'jointlab') {
      this.jointLabStage.setVisible(session.showOverlays);
      this.jointLabStage.focusCameraOnCharacterNow();
    } else if (session.studioMode === 'horselab') {
      this.horseLabStage.setVisible(true);
      this.horseLabStage.applyCameraPresetNow();
    } else {
      this.restoreWorkCameraFromProject();
    }

    engine.onTrainWhistle = () => this.playSoundEffect('trainWhistle', 0.6);
    engine.timeline = {
      filmTimeSec: () => {
        if (this.session.studioMode === 'animate') {
          const t = this.session.exactFrame / FPS;
          if (this.session.project.id === OPENING) return CROSSING + t;
          const spec = filmSetSpec(this.session.project.id);
          if (spec?.worldTime) return spec.worldTime(t);
        }
        return this.session.globalFilmTimeSec;
      },
      beforeFrame: (now) => this.beforeFrame(now),
      drivesActor: () => this.session.studioMode !== 'playtest' && !this.recLive,
      afterPose: () => this.afterPose(),
      beforeCamera: () => this.beforeCamera(),
      resolveRenderCamera: (dt, vpAspect) => this.resolveRenderCamera(dt, vpAspect),
      onViewportPointerDown: (e, ndc, dom) => this.onPointerDown(e, ndc, dom),
      onViewportPointerMove: (e, ndc, dx, dy, fh) => this.onPointerMove(e, ndc, dx, dy, fh),
      onViewportPointerUp: (e) => this.onPointerUp(e),
      onViewportWheel: (delta) => this.onWheel(delta),
    };
  }

  /**
   * Dipanggil langsung dari event klik user saat masuk ke `Playtest` agar browser langsung mengizinkan
   * `requestPointerLock()` pada milidetik pertama tanpa menunggu frame berikutnya!
   */
  enterPlaytestImmediately() {
    this.prevStudioMode = 'playtest';
    this.engine.director.cancel();
    this.engine.world.targetMarker.visible = false;
    this.engine.cam.freeOrbitPivot = null;
    if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
      const sp = this.session.file.map.spawn;
      this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
      if (this.engine.settings.follow) {
        this.engine.applyCameraPreset(
          this.engine.settings.cameraPreset,
          (sp.headingDeg * Math.PI) / 180 + Math.PI
        );
      }
    }
    this.engine.schedulePersist();
    this.engine.requestMouseLook();
  }

  /**
   * Tempatkan kamera bebas (Spectator — origin di mata user) tepat di posisi Kamera Aktif saat ini!
   * Bila `stepBack === true` (tekan `0`), mundur 0.95m persis di belakang kamera tersebut agar user
   * langsung melihat piramida kamera itu di depannya di lokasi yang sama!
   */
  placeSpectatorAtActiveCamera(stepBack: boolean) {
    const cin = this.session.project.cinematography;
    const shot = evaluateActiveShot(cin, this.session.exactFrame, this.locateActor);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;

    if (!stepBack) {
      this.engine.cam.placeSpectator(shot.eye, shot.target);
      return;
    }

    const dx = shot.eye[0] - shot.target[0];
    const dy = shot.eye[1] - shot.target[1];
    const dz = shot.eye[2] - shot.target[2];
    const len = Math.max(0.001, Math.hypot(dx, dy, dz));
    const behindEye: V3 = [
      +(shot.eye[0] + (dx / len) * 0.95).toFixed(2),
      +(shot.eye[1] + 0.18).toFixed(2),
      +(shot.eye[2] + (dz / len) * 0.95).toFixed(2),
    ];
    this.engine.cam.placeSpectator(behindEye, shot.target);
  }

  private restoreWorkCameraFromProject() {
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;

    const wc = this.session.project.cinematography.workCamera;
    if (
      wc?.eye &&
      wc.eye.length === 3 &&
      wc.eye.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
      wc.target &&
      wc.target.length === 3 &&
      wc.target.every((v) => typeof v === 'number' && Number.isFinite(v))
    ) {
      this.engine.cam.placeSpectator(wc.eye, wc.target);
      return;
    }
    // Fallback cerdas: tempatkan tepat di belakang kamera pembuka project ini!
    this.placeSpectatorAtActiveCamera(true);
  }

  saveWorkCameraToProject() {
    const wc = this.session.project.cinematography.workCamera;
    const p = this.engine.cam.flyPos;
    const t = this.engine.cam.sTarget;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return;
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.z)) return;
    wc.eye = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)];
    wc.target = [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)];
    wc.yaw = Number.isFinite(this.engine.cam.yaw) ? +this.engine.cam.yaw.toFixed(3) : 0;
    wc.pitch = Number.isFinite(this.engine.cam.pitch) ? +this.engine.cam.pitch.toFixed(3) : 0;
  }

  /** Putar arah pandang Spectator ke sumbu kardinal saat klik bola sumbu X/Y/Z di pojok kanan atas Viewport! */
  snapSpectatorOrientation(axis: 'x' | '-x' | 'y' | '-y' | 'z' | '-z') {
    if (this.session.viewMode === 'viewfinder') {
      this.session.setViewMode('free', true);
    }
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const map: Record<typeof axis, [number, number]> = {
      x: [Math.PI / 2, 0],
      '-x': [-Math.PI / 2, 0],
      z: [0, 0],
      '-z': [Math.PI, 0],
      y: [0, 1.44],
      '-y': [0, -1.44],
    };
    const [yaw, pitch] = map[axis];
    this.engine.cam.setAngles(yaw, pitch, this.engine.cam.dist, false);
  }

  private recordActorHistoryFrame(frameIdx: number, isNearTarget = true) {
    for (const a of this.slots.values()) {
      let arr = this.actorHistory.get(a.id);
      if (!arr) {
        arr = [];
        this.actorHistory.set(a.id, arr);
      }
      const boundH = this.findBoundHorseForActor(a.id);
      let xVal = a.loco.x;
      let yVal = a.loco.groundS.value;
      let zVal = a.loco.z;
      let headVal = a.loco.heading;
      if (boundH && boundH.mountCtrl.isActive) {
        headVal = boundH.loco.heading;
        if (!isNearTarget && boundH.mountCtrl.state === 'mounted') {
          xVal = boundH.loco.x;
          yVal = boundH.loco.groundY + 0.62;
          zVal = boundH.loco.z;
        } else {
          xVal = boundH.mountCtrl.curRiderPose.pelvis.x;
          yVal = boundH.mountCtrl.curRiderPose.pelvis.y - 0.92;
          zVal = boundH.mountCtrl.curRiderPose.pelvis.z;
        }
      } else if (a.actions.state !== 'grounded') {
        xVal = a.actions.curWorldPose.pelvis.x;
        yVal = a.actions.curWorldPose.pelvis.y - 0.90;
        zVal = a.actions.curWorldPose.pelvis.z;
      }
      arr[frameIdx] = {
        x: xVal,
        y: yVal,
        z: zVal,
        headingRad: headVal,
        scale: a.scale,
      };
    }
    for (const h of this.horseSlots.values()) {
      let arr = this.actorHistory.get(h.id);
      if (!arr) {
        arr = [];
        this.actorHistory.set(h.id, arr);
      }
      arr[frameIdx] = h.loco.isRagdolling
        ? {
            x: h.loco.curSnap.x,
            y: h.loco.curSnap.barrelY - 1.15,
            z: h.loco.curSnap.z,
            headingRad: h.loco.curSnap.heading,
            scale: 1.18,
          }
        : {
            x: h.loco.x,
            y: h.loco.groundY,
            z: h.loco.z,
            headingRad: h.loco.heading,
            scale: 1.18,
          };
    }
  }

  /**
   * Titik pegangan tepi depan daun pintu geser (FX `slideDoor`) terdekat dari aktor pada frame film: sisi DALAM daun,
   * beberapa cm dari tepi yang bergerak. Dihitung analitik dari kunci FX (sinkron persis dengan gerak pintu).
   */
  /** Titik pegangan dunia untuk pose yang berinteraksi dengan benda/kuda di dekatnya. */
  private poseGrip(a: StageActorSlot, frame: number): [number, number, number] | null {
    const pose = a.curActing.pose;
    if (pose !== 'feed' && a.feedHorse) {
      a.feedHorse.loco.reach = null;
      a.feedHorse = null;
    }
    if (pose === 'doorPull') return this.doorGrip(a, frame);
    if (pose !== 'hoof' && pose !== 'feed') return null;
    let best: StageHorseSlot | null = null;
    let bd = 3.2;
    for (const h of this.horseSlots.values()) {
      const d = Math.hypot(h.loco.x - a.loco.x, h.loco.z - a.loco.z);
      if (d < bd) {
        bd = d;
        best = h;
      }
    }
    if (!best) return null;
    const L = best.loco;
    const fx = Math.sin(L.heading);
    const fz = Math.cos(L.heading);
    const rx = -Math.cos(L.heading);
    const rz = Math.sin(L.heading);
    if (pose === 'feed') {
      // kuda menjulurkan kepala ke tangan (apel); tangan menuju mulut kuda yang sebenarnya
      best.loco.reach = { x: a.loco.x, y: 1.3, z: a.loco.z };
      a.feedHorse = best;
      const hg = best.model.headGroup;
      hg.updateWorldMatrix(true, false);
      const m = hg.localToWorld(new THREE.Vector3(0, -0.07, 0.27));
      return [m.x, m.y, m.z];
    }
    // kaki depan di sisi tempat aktor berada
    const side = Math.sign((a.loco.x - L.x) * rx + (a.loco.z - L.z) * rz) || 1;
    return [L.x + fx * 0.62 + rx * side * 0.2, L.groundY, L.z + fz * 0.62 + rz * side * 0.2];
  }

  private doorGrip(a: StageActorSlot, frame: number): [number, number, number] | null {
    let best: [number, number, number] | null = null;
    let bestD = 2.2;
    for (const d of this.session.project.aiStage.fx ?? []) {
      if (d.kind !== 'slideDoor') continue;
      const o = this.engine.scene.getObjectByName(d.name) as THREE.Mesh | undefined;
      if (!o) continue;
      if (o.userData.baseZ === undefined) o.userData.baseZ = o.position.z;
      if (o.userData.halfZ === undefined) {
        const bb = new THREE.Box3().setFromObject(o);
        o.userData.halfZ = (bb.max.z - bb.min.z) / 2;
        o.userData.innerX = bb.min.x - o.position.x; // offset sisi barat (dalam kandang) dari pusat
      }
      const u = Math.max(0, Math.min(1, (frame - d.f0) / Math.max(1, d.f1 - d.f0)));
      const zc = o.userData.baseZ + d.dz * (u * u * (3 - 2 * u));
      const edgeZ = zc + Math.sign(d.dz) * (o.userData.halfZ - 0.07);
      const gx = o.position.x + o.userData.innerX - 0.03;
      const dist = Math.hypot(gx - a.loco.x, edgeZ - a.loco.z);
      if (dist < bestD) {
        bestD = dist;
        best = [gx, a.loco.groundS.value, edgeZ];
      }
    }
    return best;
  }

  private locWP = createWorldPose();
  private locPk: number[] = [];
  /** Posisi aktor/kuda dari take / pose key / tahan pose di frame `f` (null bila frame itu procedural). */
  private locateFromAnim(actorId: string, f: number): ActorPoseSample | null {
    const tr = this.session.animTrack(actorId);
    if (!tr || tr.muted || !(tr.takes?.length || tr.poseKeys?.length)) return null;
    const clips = this.session.project.actorAnim?.clips;
    if (tr.rig === 'human') {
      if (!sampleBase('human', tr.takes, tr.poseKeys, clips, f, this.locWP, null)) return null;
      const wp = this.locWP;
      const fx = new THREE.Vector3(0, 0, 1).applyQuaternion(wp.torsoQ);
      const spec = this.session.project.aiStage.actors.find((a) => a.id === actorId);
      const sc = findLook(spec?.character)?.scale ?? 1;
      return { x: wp.pelvis.x, y: wp.groundY, z: wp.pelvis.z, headingRad: Math.atan2(fx.x, fx.z), scale: sc };
    }
    if (tr.rig === 'horse') {
      if (!sampleBase('horse', tr.takes, tr.poseKeys, clips, f, null, this.locPk)) return null;
      const k = this.locPk;
      return { x: k[0], y: k[2], z: k[1], headingRad: k[3], scale: 1.18 };
    }
    return null;
  }

  locateActor = (actorId: string, exactFrame: number): ActorPoseSample | null => {
    if (actorId.startsWith('world:')) return this.locateWorld(actorId);
    const proj = this.session.project;
    if (actorId === 'bullet') {
      // kamera membidik 'chest' (+1.22 m): turunkan agar target tepat di peluru
      const bl = this.bulletAt(exactFrame);
      return bl ? { ...bl, y: bl.y - 1.22 } : null;
    }

    // 0a) Rekam di scene: subjek (dan kudanya) digerakkan pemain engine
    const rec = this.session.sceneRec;
    if (rec && this.recLive) {
      const e = this.engine;
      if (actorId === rec.subject.id && rec.subject.kind === 'actor') {
        const sc = findLook(this.slots.get(actorId)?.spec.character)?.scale ?? 1;
        return { x: e.loco.x, y: e.loco.groundS.value, z: e.loco.z, headingRad: e.loco.heading, scale: sc };
      }
      if (this.recHorseTaken && actorId === rec.horseId) {
        return { x: e.horseLoco.x, y: e.horseLoco.groundY, z: e.horseLoco.z, headingRad: e.horseLoco.heading, scale: 1.18 };
      }
    }
    // 0b) Gerak dari take / pose key bake / tahan pose (hasil rekaman) → kamera Ikuti mengikuti posisi rekaman
    if (this.session.studioMode === 'animate') {
      const tk = this.locateFromAnim(actorId, exactFrame);
      if (tk) return tk;
    }

    // 0) PRIORITAS UTAMA: Gunakan riwayat simulasi aktual per-frame (`actorHistory`) sinkron dengan frame aktor
    //    yang dirender (`Math.floor(this.session.exactFrame)`), menghilangkan 100% goyang/teleport/beat-judder!
    if (this.session.studioMode === 'animate') {
      const hist = this.actorHistory.get(actorId);
      if (hist && hist.length > 0) {
        const maxRenderIdx = Math.min(hist.length - 1, Math.max(0, Math.floor(this.session.exactFrame)));
        const clamped = Math.max(0, Math.min(maxRenderIdx, exactFrame));
        const i0 = Math.floor(clamped);
        const i1 = Math.min(maxRenderIdx, i0 + 1);
        const p0 = hist[i0];
        const p1 = hist[i1] ?? p0;
        if (p0) {
          const t = clamped - i0;
          if (t <= 1e-4 || i0 === i1 || !p1) return { ...p0 };
          let dHead = p1.headingRad - p0.headingRad;
          while (dHead > Math.PI) dHead -= Math.PI * 2;
          while (dHead < -Math.PI) dHead += Math.PI * 2;
          return {
            x: p0.x + (p1.x - p0.x) * t,
            y: p0.y + (p1.y - p0.y) * t,
            z: p0.z + (p1.z - p0.z) * t,
            headingRad: p0.headingRad + dHead * t,
            scale: p0.scale,
          };
        }
      }
    }

    // 1) Fallback sebelum frame 0 selesai disimulasikan (mis. saat mengganti scene/mode)
    const hSlot = this.horseSlots.get(actorId);
    if (hSlot && this.session.studioMode === 'animate') {
      return {
        x: hSlot.loco.x,
        y: hSlot.loco.groundY,
        z: hSlot.loco.z,
        headingRad: hSlot.loco.heading,
        scale: 1.18,
      };
    }
    const hSpec = (proj.aiStage.horses ?? []).find((h) => h.id === actorId);
    if (hSpec) {
      const y = hSpec.y ?? this.engine.terrain.heightAt(hSpec.x, hSpec.z, 0);
      return { x: hSpec.x, y, z: hSpec.z, headingRad: hSpec.heading * rad, scale: 1.18 };
    }

    const spec = proj.aiStage.actors.find((a) => a.id === actorId);
    if (!spec) return null;
    const look = findLook(spec.character);
    const scale = look?.scale ?? 1;

    const slot = this.slots.get(actorId);
    if (slot && this.session.studioMode === 'animate') {
      const boundHorse = this.findBoundHorseForActor(actorId);
      const yVal =
        boundHorse && boundHorse.mountCtrl.isActive
          ? boundHorse.mountCtrl.curRiderPose.pelvis.y - 0.92
          : slot.actions.state !== 'grounded'
            ? slot.actions.curWorldPose.pelvis.y - 0.90
            : slot.loco.groundS.value;
      return {
        x: slot.loco.x,
        y: yVal,
        z: slot.loco.z,
        headingRad: slot.loco.heading,
        scale: slot.scale,
      };
    }

    for (const k of proj.aiStage.keys) {
      if (
        k.kind === 'ragdoll' &&
        k.actor === actorId &&
        k.baked &&
        exactFrame >= k.frame &&
        exactFrame < k.frame + k.baked.durationFrames
      ) {
        sampleBakedClip(k.baked, exactFrame - k.frame, this.scratchPose);
        const gy = this.engine.terrain.heightAt(
          this.scratchPose.pelvis.x,
          this.scratchPose.pelvis.z,
          this.scratchPose.pelvis.y
        );
        return {
          x: this.scratchPose.pelvis.x,
          y: Math.min(this.scratchPose.pelvis.y, gy),
          z: this.scratchPose.pelvis.z,
          headingRad: spec.heading * rad,
          scale,
        };
      }
    }

    const filmShim: Film = {
      version: 1,
      map: 'town',
      title: proj.title,
      duration: proj.duration,
      actors: proj.aiStage.actors,
      keys: proj.aiStage.keys,
    };
    const st = actorAt(filmShim, spec, exactFrame);
    const y = st.y ?? this.engine.terrain.heightAt(st.x, st.z, 0);
    return {
      x: st.x,
      y,
      z: st.z,
      headingRad: st.heading * rad,
      scale,
    };
  };

  /** Pindahkan mata Spectator tepat 2.6m di depan wajah aktor sambil tetap mempertahankan origin di mata kamera user! */
  focusWorkCameraOnActor(actorId: string) {
    const sample = this.locateActor(actorId, this.session.exactFrame);
    if (!sample) return;
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const headY = sample.y + 1.42 * sample.scale;
    const eye: V3 = [
      +(sample.x + Math.sin(sample.headingRad + 0.35) * 2.8).toFixed(2),
      +(headY + 0.25).toFixed(2),
      +(sample.z + Math.cos(sample.headingRad + 0.35) * 2.8).toFixed(2),
    ];
    this.engine.cam.placeSpectator(eye, [sample.x, headY - 0.1, sample.z]);
  }

  /* ───────── Take: rekam (Playtest) & pasang (Animate) ───────── */

  private takeCount = 0;
  /** F9 di Playtest: mulai / berhenti merekam take. Mengembalikan state baru (true = merekam). */
  toggleTakeRecording(): boolean {
    const rec = this.takeRecorder;
    if (!rec.active) {
      if (this.session.studioMode !== 'playtest') return false;
      rec.start(this.engine.simTime);
      this.session.notify();
      return true;
    }
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const clip = rec.stop(`Take ${++this.takeCount} · ${hh}:${mm}`, rigmoId('take'));
    if (clip) this.session.addRecordedTake(clip);
    this.session.notify();
    return false;
  }

  /**
   * Pasang take library ke aktor di playhead. `align` = putar & geser agar awal take tepat di posisi/arah aktor
   * saat ini; `linkHorseId` = take penunggang yang direkam sambil berkuda → kudanya ikut dipasang (terkait).
   */
  async placeTakeOnActor(actorId: string, takeId: string, opts: { align: boolean; linkHorseId?: string | null }) {
    const clip = await this.session.getTakeClip(takeId);
    const rig = this.session.animRigOf(actorId);
    if (!clip || !rig) return false;
    const part: 'human' | 'horse' = rig === 'human' ? 'human' : 'horse';
    if (part === 'human' ? !clip.human : !clip.horse) return false;
    const f0 = this.session.frame;
    let xf: TakeXf = { ...IDENTITY_XF };
    // take masinis: kereta terikat rel → aktor dikunci di posisi dunia aslinya (tanpa penyelarasan)
    const trainTake = !!clip.trainDriven && !!clip.train?.length && this.session.trainAvailable;
    if (opts.align && !trainTake) {
      if (part === 'human') {
        const slot = this.slots.get(actorId);
        const a = slot?.view.baseWP;
        if (a) {
          const t = unpackHuman(clip.human!, 0, createWorldPose());
          const qa = bodyYawQuat(a.torsoQ, new THREE.Quaternion());
          const qt = bodyYawQuat(t.torsoQ, new THREE.Quaternion());
          const ya = new THREE.Euler().setFromQuaternion(qa, 'YXZ').y;
          const yt = new THREE.Euler().setFromQuaternion(qt, 'YXZ').y;
          xf = { yaw: ya - yt, ox: t.pelvis.x, oz: t.pelvis.z, dx: a.pelvis.x - t.pelvis.x, dy: a.groundY - t.groundY, dz: a.pelvis.z - t.pelvis.z };
        }
      } else {
        const b = this.horseSlots.get(actorId)?.model.lastBaseIK;
        const h = clip.horse!;
        if (b) xf = { yaw: b.heading - h[3], ox: h[0], oz: h[1], dx: b.x - h[0], dy: b.groundY - h[2], dz: b.z - h[1] };
      }
    }
    const link = opts.linkHorseId && part === 'human' && clip.horse ? rigmoId('link') : undefined;
    const mk = (p: 'human' | 'horse'): PlacedTake => ({
      id: rigmoId('pt'),
      clip: clip.id,
      name: clip.name,
      part: p,
      f0,
      inF: 0,
      outF: clip.n - 1,
      xf: { ...xf },
      link,
    });
    const entries = [{ actorId, take: mk(part) }];
    if (link && opts.linkHorseId) entries.push({ actorId: opts.linkHorseId, take: mk('horse') });
    const trainKeys = trainTake ? reduceScalarKeys(unwrapLaps(clip.train!, ROUTE_LENGTH), f0, 0.03) : undefined;
    this.session.placeTakes(entries, clip, trainKeys);
    return true;
  }

  /* ═══════════════════════ REKAM LANGSUNG DI SCENE ═══════════════════════
   * Subjek (aktor / kuda / kereta) diambil alih tepat di pose & posisinya pada frame mulai, dikendalikan dengan
   * kontrol Playtest penuh, sementara film berjalan real-time (jam = waktu simulasi) dan pemeran lain ikut main.
   * Selesai (F9) → take langsung terpasang di frame mulai (tanpa penyelarasan), rentang lama diganti.
   */

  /** Subjek sudah diambil alih (engine menyimulasikan pemain), selama hitung mundur & rekam. */
  get recLive(): boolean {
    const r = this.session.sceneRec;
    return !!r && r.phase !== 'prep';
  }
  private get recFollowCam(): boolean {
    return this.recLive;
  }
  private recPrepFrames = 0;
  /** Subjek berdiri di dek kereta khusus film set → kereta fisika mengikuti kereta yang tampil. */
  private recOnTrain = false;
  /** Lantai bergerak (kereta fisika) yang dinonaktifkan selama rekam (kereta fisika tak terlihat). */
  private recSavedMoving: Engine['terrain']['moving'] | null = null;
  private recPrevHorse = new Map<string, { x: number; z: number }>();
  /** Pinggul aktor di frame sebelum mulai (kecepatan awal "ikut scene" untuk jalan kaki). */
  private recPrevHuman = new Map<string, { x: number; z: number }>();
  /** Jarak subjek dipindah ke pelana kuda lain saat ambil alih (opsi "Naik kuda") → take tanpa blend masuk bila jauh. */
  private recMountJump = 0;
  private recSimT0 = 0;
  /** Kuda scene terdekat yang dicerminkan kuda engine (bisa dinaiki dengan E selama rekam). */
  private recHorseProxy: string | null = null;
  /** Kuda engine sedang mewakili kuda scene (ditunggangi sejak awal / dinaiki selama rekam / subjek kuda). */
  private recHorseTaken = false;
  private recSave: {
    look: string | null;
    coat: ReturnType<Engine['getHorseCoat']>;
    mode: Engine['settings']['playtestMode'];
    timeScale: number;
    follow: boolean;
    preset: Engine['settings']['cameraPreset'];
    camDist: number;
    viewMode: 'free' | 'viewfinder';
    specPos: boolean;
    trainDrive: 'schedule' | 'manual' | null;
  } | null = null;

  /** Mulai rekam subjek di scene (dari tombol Rekam / F9). False bila tidak bisa dimulai. */
  beginSceneRecording(subject: SceneRecSubject): boolean {
    const s = this.session;
    if (s.sceneRec || s.studioMode !== 'animate' || this.engine.mapLoad.active || this.takeRecorder.active) return false;
    if (this.renderJob?.active) return false;
    let subj = subject;
    // kuda yang sedang ditunggangi → rekam penunggangnya (kuda ikut terekam & terkait)
    if (subj.kind === 'horse') {
      const rider = this.riderOfHorse(subj.id);
      if (rider) {
        const a = s.project.aiStage.actors.find((x) => x.id === rider);
        subj = { kind: 'actor', id: rider, name: a?.name || rider };
      }
    }
    if (subj.kind === 'train' && !this.engine.world.train) return false;
    if (subj.kind === 'actor' && !this.slots.has(subj.id)) return false;
    if (subj.kind === 'horse' && !this.horseSlots.has(subj.id)) return false;
    const o = s.sceneRecOpts;
    s.pause();
    let f0 = s.frame;
    const shot = s.getActiveShotRange();
    if (o.startFrom === 'shotStart') f0 = shot.startFrame;
    let stop: number | null = null;
    if (o.autoStop === 'shotEnd') stop = o.startFrom === 'shotStart' || (f0 >= shot.startFrame && f0 < shot.endFrame) ? shot.endFrame : null;
    else if (o.autoStop === 'workEnd') stop = s.project.workArea[1];
    if (stop !== null && stop <= f0 + 1) stop = null;
    // frame sebelum mulai dulu (untuk kecepatan awal kuda), lalu frame mulai
    s.seek(Math.max(0, f0 - 1));
    s.sceneRecPicker = false;
    s.sceneRec = { subject: subj, startFrame: f0, stopFrame: stop, phase: 'prep', countdownEndsAt: 0, horseId: null };
    this.recPrepFrames = 0;
    this.recHorseProxy = null;
    this.recHorseTaken = false;
    this.recMountJump = 0;
    s.notify();
    return true;
  }

  /** Keterangan singkat subjek di panel pilih rekam (berkuda / ditunggangi / jumlah rekaman). */
  sceneRecMeta(subj: SceneRecSubject): string {
    const s = this.session;
    const horseName = (id: string) => (s.project.aiStage.horses ?? []).find((h) => h.id === id)?.name ?? id;
    const actorName = (id: string) => s.project.aiStage.actors.find((a) => a.id === id)?.name ?? id;
    const parts: string[] = [];
    if (subj.kind === 'actor') {
      const plan = this.sceneRecMountPlan(subj.id);
      if (plan) parts.push(plan.already ? `naik ${horseName(plan.horseId)}` : `→ naik ${horseName(plan.horseId)}`);
    } else if (subj.kind === 'horse') {
      const r = this.riderOfHorse(subj.id);
      if (r) parts.push(`ditunggangi ${actorName(r)}`);
    }
    if (subj.kind !== 'train') {
      const n = (s.animTrack(subj.id)?.takes ?? []).filter((t) => t.source === 'scene').length;
      if (n) parts.push(`${n} rekaman`);
    } else {
      const n = s.animTrack(TRAIN_ID)?.ch[TRAIN_CH]?.length ?? 0;
      if (n) parts.push(`${n} key`);
    }
    return parts.join(' · ');
  }

  /** Move memakai pasangan dari frame yang terlihat, termasuk pasangan hasil take. */
  movePair(actorId: string) {
    const horse = this.session.animRigOf(actorId) === 'horse';
    const horseId = horse ? actorId : this.horseOfRider(actorId);
    if (!horseId) return null;
    const riderId = horse ? this.riderOfHorse(horseId) : actorId;
    const view = riderId ? this.slots.get(riderId)?.view : null;
    return { horseId, riderId, riderBase: view?.group.visible ? view.baseWP : null };
  }

  /** Aktor yang menunggangi kuda `horseId` pada frame yang sedang tampil. */
  private riderOfHorse(horseId: string): string | null {
    const h = this.horseSlots.get(horseId);
    if (h?.riderId && h.mountCtrl.isActive) return h.riderId;
    for (const a of this.slots.keys()) if (this.horseOfRider(a) === horseId) return a;
    return null;
  }

  /**
   * Kuda yang ditunggangi aktor pada frame yang sedang tampil: dari sistem kuda stage, atau secara geometris
   * (pinggul aktor tepat di pelana) — berlaku juga untuk tunggangan yang digerakkan film set / take / pose key.
   */
  private horseOfRider(actorId: string): string | null {
    const h = this.findBoundHorseForActor(actorId);
    if (h && h.mountCtrl.isActive) return h.id;
    const slot = this.slots.get(actorId);
    const wp = this.animEditor.finalPose(actorId) ?? slot?.view.baseWP;
    if (!wp || !slot?.view.group.visible) return null;
    for (const hs of this.horseSlots.values()) {
      if (!hs.model.group.visible) continue;
      const ik = (this.animEditor.horseFinalState(hs.id) ?? hs.model.lastIK) as HorseBodyState | null;
      if (!ik) continue;
      const st = horseBodyState(ik);
      if (isRiding(wp.pelvis, st) || this.standsInStirrups(wp, st)) return hs.id;
    }
    return null;
  }

  /** Berdiri di sanggurdi / setengah berdiri di atas kuda: pinggul di atas pelana, kedua kaki terangkat dari tanah. */
  private standsInStirrups(wp: WorldPose, st: HorseBodyState): boolean {
    const sp = new THREE.Vector3(0, 0.3, -0.03).applyMatrix4(horseBodyMatrix(st, new THREE.Matrix4()));
    const dxz = Math.hypot(wp.pelvis.x - sp.x, wp.pelvis.z - sp.z);
    const dy = wp.pelvis.y - sp.y;
    if (dxz > 0.75 || dy < -0.3 || dy > 1.2) return false;
    for (let i = 0; i < 2; i++) {
      const a = wp.ankle[i];
      if (a.y - st.groundY < 0.45) return false; // kaki menapak tanah → berdiri di samping kuda
      if (Math.hypot(a.x - sp.x, a.z - sp.z) > 0.95) return false;
    }
    return true;
  }

  /** Pose badan kuda scene yang sedang tampil (setelah take/offset bila ada). */
  private horsePoseNow(horseId: string): { x: number; z: number; y: number; heading: number } | null {
    const fs = this.animEditor.horseFinalState(horseId);
    if (fs) return { x: fs.x, z: fs.z, y: fs.groundY, heading: fs.heading };
    const h = this.horseSlots.get(horseId);
    if (!h) return null;
    const ik = h.model.lastIK as unknown as { x: number; z: number; groundY: number; heading: number } | null;
    if (ik) return { x: ik.x, z: ik.z, y: ik.groundY, heading: ik.heading };
    return { x: h.loco.x, z: h.loco.z, y: h.loco.groundY, heading: h.loco.heading };
  }

  /** Ambil alih subjek di pose yang sedang tampil (frame mulai) → hitung mundur. */
  private possessSubject() {
    const s = this.session;
    const r = s.sceneRec!;
    const e = this.engine;
    const o = s.sceneRecOpts;
    const train = e.world.train;
    this.recSave = {
      look: e.playerLookId,
      coat: e.getHorseCoat(),
      mode: e.settings.playtestMode,
      timeScale: e.settings.timeScale,
      follow: e.settings.follow,
      preset: e.settings.cameraPreset,
      camDist: e.cam.dist,
      viewMode: s.viewMode,
      specPos: s.spectatorPositioning,
      trainDrive: train ? train.drive : null,
    };
    e.persistLocked = true;
    if (s.spectatorPositioning) s.setSpectatorPositioning(false);
    // tampilan diganti DULU: keluar dari viewfinder memanggil placeSpectatorAtActiveCamera yang mematikan follow —
    // bila dipanggil sesudah follow dinyalakan, WASD/E/Spasi jatuh ke kamera Spectator dan subjek tidak menerima input
    s.setViewMode(o.camera === 'shot' ? 'viewfinder' : 'free', false);
    const toDeg = 180 / Math.PI;
    const subj = r.subject;
    if (subj.kind === 'train' && train) {
      const shown = trainFilm.shown ?? { s: train.service.s, speed: train.service.speed };
      trainFilm.keyed = null;
      e.setPlayerLook(null);
      if (e.settings.playtestMode !== 'human') e.setPlaytestMode('human');
      // kereta fisika ditaruh tepat di posisi kereta yang tampil, lalu masinis masuk kabin
      train.drive = 'manual';
      train.manual = { s: shown.s, v: shown.speed, throttle: 0, brake: 0 };
      train.update(e.simTime);
      e.enterTrain();
      this.parkEngineHorse();
    } else if (subj.kind === 'horse') {
      const hp = this.horsePoseNow(subj.id)!;
      const spec = (s.project.aiStage.horses ?? []).find((h) => h.id === subj.id);
      if (spec?.coat) e.setHorseCoat(spec.coat as ReturnType<Engine['getHorseCoat']>);
      this.mirrorHorsePaint(subj.id);
      e.setPlayerLook(null);
      e.setPlaytestMode('horse');
      e.teleportTo(hp.x, hp.z, hp.heading * toDeg, hp.y, false);
      this.applyRecStartSpeed(true, subj.id, hp, hp.heading);
      this.recHorseTaken = true;
      r.horseId = subj.id;
    } else {
      const slot = this.slots.get(subj.id)!;
      const wp = this.animEditor.finalPose(subj.id) ?? slot.view.baseWP;
      // kereta khusus film set hanya visual: kereta fisika dipakai bila subjek memang berdiri di deknya,
      // selain itu kereta fisika (tak terlihat, posisi jadwal) dinonaktifkan agar tidak menabrak subjek
      const ridingNow = this.horseOfRider(subj.id);
      this.recOnTrain = trainFilm.shownBy === 'set' && !ridingNow && Math.abs(wp.groundY - DECK) < 0.25;
      if (this.recOnTrain) this.syncPhysicsTrain(true);
      else if (trainFilm.shownBy === 'set' && e.terrain.moving.length) {
        this.recSavedMoving = e.terrain.moving;
        e.terrain.moving = [];
      }
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(wp.torsoQ);
      const heading = Math.hypot(fwd.x, fwd.z) > 1e-3 ? Math.atan2(fwd.x, fwd.z) : slot.loco.heading;
      e.setPlayerLook(slot.spec.character ?? null);
      if (e.settings.playtestMode !== 'human') e.setPlaytestMode('human');
      e.teleportTo(wp.pelvis.x, wp.pelvis.z, heading * toDeg, wp.groundY, false);
      // berkuda di frame mulai, atau opsi "Naik kuda": langsung duduk di pelana kuda pilihan
      const riding = this.horseOfRider(subj.id) ?? this.recMountTarget(subj.id, wp.pelvis.x, wp.pelvis.z);
      const hp = riding ? this.horsePoseNow(riding) : null;
      if (riding && hp) {
        const spec = (s.project.aiStage.horses ?? []).find((h) => h.id === riding);
        if (spec?.coat) e.setHorseCoat(spec.coat as ReturnType<Engine['getHorseCoat']>);
        this.mirrorHorsePaint(riding);
        e.horseLoco.reset(hp.x, hp.z, hp.heading, hp.y);
        e.horseLoco.applyToModel(e.horseView, 1);
        e.mountCtrl.setMountedImmediate(e.loco, e.rig, e.actions, e.horseLoco, e.horseView);
        this.recMountJump = Math.hypot(e.loco.x - wp.pelvis.x, e.loco.z - wp.pelvis.z);
        this.applyRecStartSpeed(true, riding, hp, hp.heading);
        this.recHorseTaken = true;
        r.horseId = riding;
      } else {
        this.applyRecStartSpeed(false, subj.id, { x: wp.pelvis.x, z: wp.pelvis.z }, heading);
        // kuda scene terdekat tanpa penunggang → bisa dinaiki dengan E selama rekam
        let best: string | null = null;
        let bd = 30;
        for (const h of this.horseSlots.values()) {
          if (this.riderOfHorse(h.id)) continue;
          const p = this.horsePoseNow(h.id);
          if (!p) continue;
          const d = Math.hypot(p.x - wp.pelvis.x, p.z - wp.pelvis.z);
          if (d < bd) {
            bd = d;
            best = h.id;
          }
        }
        this.recHorseProxy = best;
        if (best) {
          const spec = (s.project.aiStage.horses ?? []).find((h) => h.id === best);
          if (spec?.coat) e.setHorseCoat(spec.coat as ReturnType<Engine['getHorseCoat']>);
          this.mirrorHorsePaint(best);
          this.mirrorProxyHorse();
        } else this.parkEngineHorse();
      }
    }
    // kamera: orang ketiga di belakang subjek (juga dipakai sebagai acuan arah WASD saat memakai kamera shot)
    e.settings.follow = true;
    e.cam.setFollow(true);
    if (subj.kind !== 'train') {
      e.settings.cameraPreset = 'tps';
      const yaw = subj.kind === 'horse' || this.recHorseTaken ? e.horseLoco.heading : e.loco.heading;
      e.applyCameraPreset('tps', yaw + Math.PI);
    }
    e.settings.timeScale = 0; // scene diam selama hitung mundur
    r.phase = 'countdown';
    r.countdownEndsAt = performance.now() + o.countdownSec * 1000;
    e.requestMouseLook();
    s.notify();
  }

  /**
   * Kecepatan awal subjek saat diambil alih (opsi "Kecepatan awal"). "Ikut scene" = kecepatan subjek di frame
   * mulai (kuda yang sedang berlari tidak berhenti mendadak, aktor yang berjalan terus berjalan); jalan / lari /
   * trot / canter / gallop = langsung melaju ke arah hadap. Kecepatan itu ditahan (tempomat) sampai W / S / Ctrl.
   */
  private applyRecStartSpeed(horse: boolean, id: string, now: { x: number; z: number }, heading: number) {
    const e = this.engine;
    const o = this.session.sceneRecOpts;
    const opt = horse ? o.startHorse : o.startFoot;
    if (opt === 'stop') return e.startRecMotion(horse, 0, heading);
    if (opt === 'scene') {
      const prev = (horse ? this.recPrevHorse : this.recPrevHuman).get(id);
      if (!prev) return e.startRecMotion(horse, 0, heading);
      const vx = (now.x - prev.x) * FPS;
      const vz = (now.z - prev.z) * FPS;
      const sp = Math.hypot(vx, vz);
      if (sp < 0.3 || sp > (horse ? 25 : 9)) return e.startRecMotion(horse, 0, heading);
      return e.startRecMotion(horse, sp, Math.atan2(vx, vz));
    }
    const walk = e.settings.speed;
    const sp = horse
      ? Engine.horseSpeedForPace(HORSE_START_PACE[opt as Exclude<SceneRecHorseStart, 'scene' | 'stop'>])
      : opt === 'run'
        ? Math.max(walk * 2.4, 5.6)
        : walk;
    e.startRecMotion(horse, sp, heading);
  }

  /** Kuda tujuan opsi "Naik kuda" untuk aktor yang berjalan kaki di frame mulai (null = tetap jalan kaki). */
  private recMountTarget(actorId: string, x: number, z: number): string | null {
    const want = this.session.sceneRecOpts.mount;
    if (!want) return null;
    const free = (id: string) => this.horseSlots.has(id) && this.horseSlots.get(id)!.model.group.visible && !this.riderOfHorse(id);
    if (want !== '*') return free(want) ? want : null;
    let best: string | null = null;
    let bd = Infinity;
    for (const id of this.horseSlots.keys()) {
      if (!free(id) || id === actorId) continue;
      const p = this.horsePoseNow(id);
      if (!p) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    return best;
  }

  /** Kuda yang akan ditunggangi subjek aktor saat rekam dimulai (berkuda di frame itu, atau opsi "Naik kuda"). */
  sceneRecMountPlan(actorId: string): { horseId: string; already: boolean } | null {
    const h = this.horseOfRider(actorId);
    if (h) return { horseId: h, already: true };
    const slot = this.slots.get(actorId);
    const wp = this.animEditor.finalPose(actorId) ?? slot?.view.baseWP;
    if (!wp) return null;
    const t = this.recMountTarget(actorId, wp.pelvis.x, wp.pelvis.z);
    return t ? { horseId: t, already: false } : null;
  }

  /**
   * Kereta yang tampil adalah kereta khusus film set (visual saja) → kereta fisika engine (dek yang bisa dipijak,
   * tabrakan) dipindah ke posisinya setiap frame, agar subjek yang berdiri / berjalan di atas kereta tetap di dek.
   */
  private syncPhysicsTrain(placeNow = false) {
    const e = this.engine;
    const wt = e.world.train;
    const sh = trainFilm.shown;
    const r = this.session.sceneRec;
    if (wt) {
      // kereta fisika hanya boleh menabrak bila berada di posisi kereta yang tampil: dikemudikan, disinkronkan ke
      // dek (subjek di atas kereta), atau di-key (kereta tampil = key). Selain itu ia kereta jadwal yang tak terlihat.
      const keyedNow = !!trainFilm.keyed && trainFilm.keyed(e.simTime) !== null;
      wt.ghost =
        !!r && r.phase !== 'prep' && trainFilm.shownBy === 'set' && !this.recOnTrain && !keyedNow && !e.trainDriving && r.subject.kind !== 'train';
    }
    if (!wt || !sh || !this.recOnTrain || trainFilm.shownBy !== 'set' || e.trainDriving || r?.subject.kind === 'train') {
      if (wt) wt.coast = false;
      return;
    }
    // posisi tampil = frame film terakhir; kereta fisika sudah maju sejak itu → ekstrapolasi ke waktu simulasi kini
    const shownSimT = r && r.phase === 'recording' ? this.recSimT0 + (this.session.exactFrame - r.startFrame) / FPS : e.simTime;
    wt.drive = 'manual';
    wt.coast = true;
    wt.manual.s = sh.s + sh.speed * Math.max(0, e.simTime - shownSimT);
    wt.manual.v = sh.speed;
    wt.manual.throttle = 0;
    wt.manual.brake = 0;
    if (placeNow) wt.update(e.simTime);
  }

  /** Kuda engine tidak dipakai → jauhkan dari scene dan kunci (tidak bisa dipanggil / dinaiki tanpa terlihat). */
  private parkEngineHorse() {
    const e = this.engine;
    e.horseLocked = true;
    e.horseLoco.reset(e.loco.x + 4000, e.loco.z + 4000, 0, 0);
    e.horseLoco.applyToModel(e.horseView, 1);
  }

  /** Warna material kuda engine yang diubah selama rekam (dikembalikan sesudahnya). */
  private recPaintSaved: Array<[THREE.Color, THREE.Color]> = [];

  /**
   * Tampilan kuda engine = kuda scene: selain coat, film set bisa mengecat material bertekstur (mis. jas hitam
   * Midnight di atas tekstur grulla). Warna material dicocokkan lewat tekstur yang sama (tekstur coat di-cache).
   */
  private mirrorHorsePaint(horseId: string) {
    this.restoreHorsePaint();
    const src = this.horseSlots.get(horseId)?.model.group;
    if (!src) return;
    type ColorMat = THREE.Material & { map?: THREE.Texture | null; color?: THREE.Color };
    const byMap = new Map<THREE.Texture, THREE.Color>();
    src.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as ColorMat[]) if (m?.map && m.color && !byMap.has(m.map)) byMap.set(m.map, m.color);
    });
    const done = new Set<THREE.Material>();
    this.engine.horseView.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as ColorMat[]) {
        if (!m?.map || !m.color || done.has(m)) continue;
        done.add(m);
        const c = byMap.get(m.map);
        if (!c || c.equals(m.color)) continue;
        this.recPaintSaved.push([m.color, m.color.clone()]);
        m.color.copy(c);
      }
    });
  }

  private restoreHorsePaint() {
    for (const [c, orig] of this.recPaintSaved) c.copy(orig);
    this.recPaintSaved = [];
  }

  /** Kuda engine mengikuti kuda scene (proxy) sampai pemain mulai menaikinya. */
  private mirrorProxyHorse() {
    const id = this.recHorseProxy;
    if (!id || this.recHorseTaken) return;
    const p = this.horsePoseNow(id);
    if (!p) return;
    const e = this.engine;
    e.horseLoco.reset(p.x, p.z, p.heading, p.y);
    e.horseLoco.applyToModel(e.horseView, 1);
  }

  /** Dipanggil tiap frame Studio sebelum `session.tick` selama ada rekaman. */
  private stepSceneRec(now: number) {
    const s = this.session;
    const r = s.sceneRec;
    if (!r) return;
    const e = this.engine;
    if (s.studioMode !== 'animate' || e.mapLoad.active) {
      this.cancelSceneRecording('Rekaman dibatalkan: mode/peta berganti.');
      return;
    }
    if (r.phase === 'prep') {
      const n = ++this.recPrepFrames;
      if (n === 3) {
        // pose kuda di frame sebelum mulai → kecepatan awal saat diambil alih
        this.recPrevHorse.clear();
        this.recPrevHuman.clear();
        if (r.startFrame > 0) {
          for (const h of this.horseSlots.keys()) {
            const p = this.horsePoseNow(h);
            if (p) this.recPrevHorse.set(h, { x: p.x, z: p.z });
          }
          for (const [id, sl] of this.slots) {
            const wp = this.animEditor.finalPose(id) ?? sl.view.baseWP;
            if (wp && sl.view.group.visible) this.recPrevHuman.set(id, { x: wp.pelvis.x, z: wp.pelvis.z });
          }
        }
        s.seek(r.startFrame);
        return;
      }
      if (n >= 6 && Math.round(s.exactFrame) === r.startFrame) this.possessSubject();
      return;
    }
    this.syncPhysicsTrain();
    if (r.phase === 'countdown') {
      if (now < r.countdownEndsAt) return;
      // mulai: jam film = waktu simulasi; sampel pertama tepat di frame mulai (t = 0)
      e.settings.timeScale = this.recSave?.timeScale || 1;
      this.recSimT0 = e.simTime;
      this.takeRecorder.start(0);
      this.sampleSceneRec();
      const f0 = r.startFrame;
      const t0 = this.recSimT0;
      s.recClock = () => f0 + (e.simTime - t0) * FPS;
      s.playing = true;
      r.phase = 'recording';
      s.notify();
      return;
    }
    // recording
    if (!this.recHorseTaken && this.recHorseProxy) {
      if (e.mountCtrl.state !== 'unmounted') {
        this.recHorseTaken = true;
        r.horseId = this.recHorseProxy;
        s.notify();
      } else this.mirrorProxyHorse();
    }
    if (r.stopFrame !== null && s.exactFrame >= r.stopFrame) this.finishSceneRecording();
  }

  /** Visibilitas selama rekam: pemain engine menggantikan subjek, kuda engine menggantikan kuda subjek. */
  private applySceneRecVisibility() {
    const s = this.session;
    const r = s.sceneRec;
    if (!r || r.phase === 'prep') return;
    const e = this.engine;
    const hideOthers = s.sceneRecOpts.others === 'hide';
    const kind = r.subject.kind;
    e.view.group.visible = kind !== 'horse';
    e.horseView.group.visible = this.recHorseTaken;
    for (const sl of this.slots.values()) if (sl.id === r.subject.id || hideOthers) sl.view.group.visible = false;
    for (const h of this.horseSlots.values()) {
      if ((this.recHorseTaken && h.id === r.horseId) || hideOthers) h.model.group.visible = false;
    }
  }

  /** Sampel satu frame rekaman (waktu relatif sejak mulai). */
  private sampleSceneRec() {
    const r = this.session.sceneRec;
    if (!r || !this.takeRecorder.active) return;
    const e = this.engine;
    const kind = r.subject.kind;
    const human = kind === 'actor' ? e.view.baseWP : null;
    let horse: HorseIKParams | null = null;
    if (kind === 'horse' || (kind === 'actor' && this.recHorseTaken)) horse = e.horseView.lastIK as unknown as HorseIKParams | null;
    else if (kind === 'actor' && this.recHorseProxy) {
      horse = (this.horseSlots.get(this.recHorseProxy)?.model.lastIK ?? null) as unknown as HorseIKParams | null;
    }
    // `manual` = benar-benar dikemudikan pemain (bukan sekadar kereta fisika yang disinkronkan ke kereta film set)
    const train = e.world.train ? { s: e.world.train.service.s, manual: e.trainDriving || kind === 'train' } : null;
    this.takeRecorder.sample(e.simTime - this.recSimT0, human, horse, e.mountCtrl.isActive, train);
  }

  /** Kembalikan engine ke keadaan sebelum rekam (Playtest sandbox tidak ikut berubah). */
  private restoreEngineAfterRec() {
    const e = this.engine;
    const sv = this.recSave;
    this.recSave = null;
    const s = this.session;
    s.recClock = null;
    s.playing = false;
    if (!sv) return;
    e.settings.timeScale = sv.timeScale;
    if (e.trainDriving) e.exitTrain(true);
    const train = e.world.train;
    if (train) {
      train.coast = false;
      train.ghost = false;
    }
    if (this.recSavedMoving) {
      e.terrain.moving = this.recSavedMoving;
      this.recSavedMoving = null;
    }
    this.recOnTrain = false;
    if (train && sv.trainDrive) {
      if (sv.trainDrive === 'schedule') train.releaseToSchedule();
      else train.drive = sv.trainDrive;
    }
    e.recCruise = null;
    e.mountCtrl.forceUnmounted(e.horseLoco);
    e.horseLocked = false;
    if (e.settings.playtestMode !== sv.mode) e.setPlaytestMode(sv.mode);
    e.setPlayerLook(sv.look);
    e.setHorseCoat(sv.coat);
    this.restoreHorsePaint();
    e.cam.setFollow(false);
    e.settings.follow = sv.follow;
    e.settings.cameraPreset = sv.preset;
    e.cam.dist = sv.camDist;
    e.exitMouseLook();
    e.view.group.visible = false;
    e.horseView.group.visible = false;
    e.persistLocked = false;
    s.setViewMode(sv.viewMode, false);
    if (sv.specPos) s.setSpectatorPositioning(true);
    this.restoreWorkCameraFromProject();
  }

  /** Selesai (F9 / tombol / berhenti otomatis): take terpasang di frame mulai, rentang lama diganti. */
  finishSceneRecording() {
    const s = this.session;
    const r = s.sceneRec;
    if (!r) return;
    if (r.phase !== 'recording') {
      this.cancelSceneRecording('Rekaman dibatalkan sebelum mulai, tidak ada yang berubah.');
      return;
    }
    this.sampleSceneRec();
    const subj = r.subject;
    const f0 = r.startFrame;
    // berhenti otomatis: rekaman dipotong tepat di frame berhenti (frame layar bisa melewatinya sedikit)
    const maxSec = r.stopFrame !== null ? (r.stopFrame - f0) / FPS : undefined;
    const clip = this.takeRecorder.stop(`${subj.name} · f${f0}`, rigmoId('take'), maxSec);
    const horseId = r.horseId;
    s.sceneRec = null;
    this.restoreEngineAfterRec();
    if (!clip) {
      s.seek(f0);
      s.setSceneRecResult(false, 'Rekaman terlalu pendek, tidak ada yang berubah.');
      return;
    }
    const parts: Array<{ actorId: string; part: 'human' | 'horse'; cutIn?: boolean }> = [];
    // dipindah jauh ke pelana kuda lain di frame mulai → potong langsung (blend akan meluncurkan aktor melintasi
    // scene). Kudanya ikut dipotong: bila kuda di-blend sendiri, pelananya tertinggal dari penunggang selama blend.
    const cutIn = this.recMountJump > 1.5;
    if (subj.kind === 'actor' && clip.human) parts.push({ actorId: subj.id, part: 'human', cutIn });
    if (subj.kind === 'horse' && clip.horse) parts.push({ actorId: subj.id, part: 'horse' });
    if (subj.kind === 'actor' && horseId && clip.horse) parts.push({ actorId: horseId, part: 'horse', cutIn });
    if (subj.kind !== 'actor') delete clip.human;
    if (!parts.some((p) => p.part === 'horse')) delete clip.horse;
    const trainKeys = clip.train?.length && (subj.kind === 'train' || clip.trainDriven) ? reduceScalarKeys(unwrapLaps(clip.train, ROUTE_LENGTH), f0, 0.03) : undefined;
    if (!trainKeys) delete clip.train;
    if (!parts.length && !trainKeys?.length) {
      s.seek(f0);
      s.setSceneRecResult(false, 'Tidak ada gerak yang terekam, tidak ada yang berubah.');
      return;
    }
    const res = s.applySceneRecording({ f0, clip, parts, trainKeys, blend: s.sceneRecOpts.blend, after: s.sceneRecOpts.after });
    if (parts.length) s.addRecordedTake(clip);
    s.seek(f0);
    const names = parts.map((p) => (p.part === 'horse' ? (s.project.aiStage.horses ?? []).find((h) => h.id === p.actorId)?.name ?? p.actorId : subj.name));
    if (trainKeys?.length) names.push('Kereta No. 27');
    const sec = ((res.f1 - f0 + 1) / FPS).toFixed(1);
    s.setSceneRecResult(true, `${names.join(' + ')} terekam: f${f0}–f${res.f1} (${sec} dtk). Ctrl+Z untuk membatalkan.`);
  }

  /** Batal (Backspace / tombol): tidak ada yang berubah di proyek. */
  cancelSceneRecording(msg = 'Rekaman dibatalkan, tidak ada yang berubah.') {
    const s = this.session;
    const r = s.sceneRec;
    if (!r) return;
    if (this.takeRecorder.active) this.takeRecorder.stop('batal', 'batal');
    s.sceneRec = null;
    this.restoreEngineAfterRec();
    s.seek(r.startFrame);
    s.setSceneRecResult(false, msg);
  }

  /** Bingkai aktor/kuda yang sedang dianimasikan dari pose yang tampil di layar (film set, cache, atau sim). */
  focusAnimActor(actorId: string) {
    if (actorId === TRAIN_ID) {
      const sv = trainFilm.shown;
      if (!sv) return;
      const f = carPose(CARS[0], sv.s);
      this.session.setViewMode('free', false);
      this.engine.cam.freeOrbitPivot = null;
      this.engine.cam.setFollow(false);
      const a = f.yaw + Math.PI + 0.7;
      const eye: V3 = [+(f.x + Math.sin(a) * 26).toFixed(2), 9, +(f.z + Math.cos(a) * 26).toFixed(2)];
      this.engine.cam.placeSpectator(eye, [f.x, 2.4, f.z]);
      return;
    }
    const p = this.animEditor.focusPoint(actorId, this.slots, this.horseSlots);
    if (!p) return this.focusWorkCameraOnActor(actorId);
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const a = p.heading + 0.55;
    const eye: V3 = [+(p.x + Math.sin(a) * p.dist).toFixed(2), +(p.y + p.lift).toFixed(2), +(p.z + Math.cos(a) * p.dist).toFixed(2)];
    this.engine.cam.placeSpectator(eye, [p.x, p.y - 0.15, p.z]);
  }

  /** Pindahkan mata Spectator tepat 1.0m di belakang objek Kamera 3D pilihan agar langsung terlihat di depan mata! */
  focusWorkCameraOnCameraEntity(cameraId: string) {
    const pose = this.session.evalCameraAtCurrentFrame(cameraId);
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const dx = pose.rawEye[0] - pose.rawTarget[0];
    const dy = pose.rawEye[1] - pose.rawTarget[1];
    const dz = pose.rawEye[2] - pose.rawTarget[2];
    const len = Math.max(0.001, Math.hypot(dx, dy, dz));
    const eye: V3 = [
      +(pose.rawEye[0] + (dx / len) * 1.05).toFixed(2),
      +(pose.rawEye[1] + 0.2).toFixed(2),
      +(pose.rawEye[2] + (dz / len) * 1.05).toFixed(2),
    ];
    this.engine.cam.placeSpectator(eye, pose.rawTarget);
  }

  /** Pindahkan mata Spectator ke lokasi zona peta tertentu. */
  jumpSpectatorToSpot(x: number, y: number, z: number, headingDeg = 0) {
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const hRad = headingDeg * rad;
    const eye: V3 = [x - Math.sin(hRad) * 4.5, y + 1.85, z - Math.cos(hRad) * 4.5];
    const tgt: V3 = [x + Math.sin(hRad) * 2.0, y + 1.35, z + Math.cos(hRad) * 2.0];
    this.engine.cam.placeSpectator(eye, tgt);
  }

  /** Blender `Ctrl + Alt + 0`: Pindahkan kamera terpilih persis ke posisi & arah pandang Spectator saat ini! */
  /**
   * Kamera baru tepat di pandangan viewport sekarang (posisi, arah, lensa) + shot mulai di playhead.
   * Durasi default `durSec` detik, dipotong oleh shot berikutnya / akhir scene.
   */
  addShotFromView(durSec = 3) {
    const cam3 = this.engine.cam.camera as THREE.PerspectiveCamera;
    const cp = cam3.position;
    const fwd = new THREE.Vector3();
    cam3.getWorldDirection(fwd);
    const dist = 6.0;
    const eye: V3 = [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)];
    const tgt: V3 = [+(cp.x + fwd.x * dist).toFixed(2), +(cp.y + fwd.y * dist).toFixed(2), +(cp.z + fwd.z * dist).toFixed(2)];
    const fovDeg = cam3.fov ?? 50;
    const focal = Math.round(Math.max(5, Math.min(200, 12 / Math.tan((fovDeg * Math.PI) / 360))));
    const cam = this.session.addCamera(eye, tgt, focal);
    const f = this.session.frame;
    const nextStart = this.session.cuts.find((c) => c.frame > f)?.frame ?? this.session.project.duration;
    const end = Math.min(f + Math.round(durSec * FPS), nextStart, this.session.project.duration);
    this.session.bindCutAtFrame(f, cam.id, cam.name, end);
    return cam;
  }

  alignSelectedCameraToWorkView() {
    const cam = this.session.selectedCamera;
    if (!cam) return;
    const cp = this.engine.cam.camera.position;
    const fwd = new THREE.Vector3();
    this.engine.cam.camera.getWorldDirection(fwd);
    const dist = 6.0;
    const eye: V3 = [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)];
    const tgt: V3 = [
      +(cp.x + fwd.x * dist).toFixed(2),
      +(cp.y + fwd.y * dist).toFixed(2),
      +(cp.z + fwd.z * dist).toFixed(2),
    ];
    this.session.updateCameraTransform(
      cam.id,
      { eye, aimMode: 'point', target: tgt },
      { forceKey: this.session.autoKey, recordUndo: true }
    );
    this.session.setViewMode('viewfinder', false);
  }

  /* ═══════════════════════ SIMULASI KARAKTER PANGGUNG AI ═══════════════════════ */

  private clearStageActors() {
    this.simCache.invalidate();
    for (const s of this.slots.values()) {
      this.engine.scene.remove(s.view.group);
      disposeTree(s.view.group);
    }
    this.slots.clear();
    for (const h of this.horseSlots.values()) {
      this.engine.scene.remove(h.model.group);
      disposeTree(h.model.group);
      this.engine.scene.remove(h.dust.group);
      h.dust.dispose();
    }
    this.horseSlots.clear();
    this.actorHistory.clear();
  }

  private findBoundHorseForActor(actorId: string): StageHorseSlot | undefined {
    for (const h of this.horseSlots.values()) {
      if (h.riderId === actorId) return h;
    }
    return undefined;
  }

  private rebuildHorseSlot(h: StageHorseSlot) {
    if (!this.sharedStageNav) {
      this.sharedStageNav = new NavSystem(
        this.engine.terrain,
        this.engine.activeMapSpec ? navBoundsForSpec(this.engine.activeMapSpec) : MAP_INFO.town.nav,
        NAV_R
      );
    }
    h.loco = new HorseLocomotion(this.engine.terrain);
    h.loco.nav = this.sharedStageNav;
    h.loco.autonomousRoam = false;
    h.loco.setIdlePersona((hashStageSeed(h.spec.id) % 100000) / 100000);
    h.loco.reset(h.spec.x, h.spec.z, h.spec.heading * rad, h.spec.y ?? 0);
    h.loco.autonomousRoam = false;
    h.mountCtrl = new HorseMountController();
    h.riderId = null;
    h.activeDirectMove = null;
    h.model.setCoat(h.spec.coat);
    h.model.setTheme(this.engine.settings.theme);
    h.loco.applyToModel(h.model, 1);
    h.frame = 0;
  }

  private findActiveBaked(a: StageActorSlot, frame: number): RagdollKey | undefined {
    for (const rk of a.ragdolls) {
      if (!rk.baked) continue;
      if (frame >= rk.frame && frame < rk.frame + rk.baked.durationFrames) return rk;
    }
    return undefined;
  }

  private rebuildSlot(a: StageActorSlot) {
    const start = a.moves.find((k) => k.frame === 0) ?? a.spec;
    if (!this.sharedStageNav) {
      this.sharedStageNav = new NavSystem(
        this.engine.terrain,
        this.engine.activeMapSpec ? navBoundsForSpec(this.engine.activeMapSpec) : MAP_INFO.town.nav,
        NAV_R
      );
    }
    a.drive = undefined;
    a.loco = new Locomotion(this.engine.terrain);
    a.loco.nav = this.sharedStageNav;
    a.loco.reset(start.x, start.z, start.heading * rad, start.y);
    a.targetHeadingRad = start.heading * rad;
    a.view.face.invalidate();
    a.rig = new Rig(a.loco);
    a.rig.face.setScript(
      a.lines.map((l) => ({
        text: l.text,
        start: l.frame / FPS,
        duration: l.voice?.duration ?? l.dur,
        levels: l.voice?.levels,
      }))
    );
    a.curActing = a.gestures.get(0) ?? a.spec;
    a.poseStartFrame = 0;
    applyRigActing(a, this.slots.values(), 0, 0, true);
    a.rig.update(1, 0);
    a.actions = new ActionMachine(a.loco, a.rig);
    a.actions.config = { ...this.engine.actions.config };
    a.frame = 0;
  }

  private stepSlotSingleFrame(a: StageActorSlot, f: number, targetIntFrame: number) {
    const bk = this.findActiveBaked(a, f);
    if (bk?.baked) {
      const endFrame = bk.frame + bk.baked.durationFrames;
      if (f + 1 === endFrame) {
        const wp = a.actions.curWorldPose;
        const ep = bk.baked.endPlacement;
        unpackWorldPose(bk.baked.frames[bk.baked.frames.length - 1], wp);
        copyWorldPose(a.actions.prevWorldPose, wp);
        a.loco.handoffFromExternal({
          x: ep.x,
          z: ep.z,
          y: ep.y,
          vx: 0,
          vz: 0,
          heading: ep.heading * rad,
          leftAnkle: { x: wp.ankle[0].x, z: wp.ankle[0].z },
          rightAnkle: { x: wp.ankle[1].x, z: wp.ankle[1].z },
        });
        a.targetHeadingRad = ep.heading * rad;
        a.actions.state = 'grounded';
        a.rig.face.sampleAt((f + 1) / FPS);
        writeWorldPoseToRig(wp, a.loco, a.rig);
      } else if (f + 1 === targetIntFrame) {
        const wp = a.actions.curWorldPose;
        sampleBakedClip(bk.baked, f + 1 - bk.frame, wp);
        copyWorldPose(a.actions.prevWorldPose, wp);
        a.actions.syncLocoRootToWorldPose(wp);
        a.rig.face.sampleAt((f + 1) / FPS);
        writeWorldPoseToRig(wp, a.loco, a.rig);
      }
      a.frame = f + 1;
      return;
    }

    directWalk(a, f);
    const jk = a.jumpMap.get(f);
    if (jk) a.actions.triggerJump({ height: jk.height, power: jk.power, toX: jk.toX, toZ: jk.toZ });

    const rk = a.ragdollMap.get(f);
    if (rk && !rk.baked) {
      a.actions.config.autoRevive = rk.includeRevive;
      a.actions.config.autoReviveFatal = rk.includeRevive && !!rk.fatal;
      a.actions.config.autoReviveDelay = rk.reviveDelay ?? 0.75;
      const wp = a.actions.curWorldPose;
      a.actions.applyImpact({
        vx: rk.impulse[0],
        vy: rk.impulse[1],
        vz: rk.impulse[2],
        hitPoint: rk.hitPointOffset
          ? [
              wp.pelvis.x + rk.hitPointOffset[0],
              wp.pelvis.y + rk.hitPointOffset[1],
              wp.pelvis.z + rk.hitPointOffset[2],
            ]
          : undefined,
        forceRagdoll: true,
        fatal: rk.fatal,
      });
    }

    const pNext = a.gestures.get(f + 1);
    let exprChanged = false;
    if (pNext) {
      exprChanged = pNext.expression !== a.curActing.expression;
      if (pNext.pose !== a.curActing.pose) a.poseStartFrame = f + 1;
      a.curActing = pNext;
    }

    a.grip = this.poseGrip(a, f + 1);
    applyRigActing(a, this.slots.values(), f + 1, (f + 1) / FPS, exprChanged);

    for (let tick = 1; tick <= 5; tick++) {
      a.actions.step(FIXED_DT, undefined, (f + tick / 5) / FPS);
    }
    // ActionMachine.step already advances the rig (including face) once per physics tick.
    if (a.actions.state !== 'grounded') a.rig.face.sampleAt((f + 1) / FPS);
    a.frame = f + 1;
  }

  /**
   * Saat idle (pause, tanpa input ±0.4 s, bukan render film), majukan simulasi beberapa frame per loop (±12 ms)
   * dari frame terjauhnya dan rekam ke cache. Frame yang TAMPIL tetap diambil dari cache, jadi gambar tidak berubah.
   */
  private backgroundFill(target: number, filming: boolean) {
    const s = this.session;
    if (s.playing || filming || !this.simCache.enabled || s.studioMode !== 'animate') return this.syncCacheIndicator();
    if (performance.now() - this.lastInputAt < 400) return this.syncCacheIndicator();
    const actors = [...this.slots.values()];
    const horses = [...this.horseSlots.values()];
    if (actors.length === 0 && horses.length === 0) return;
    if (!this.simCache.has(target, actors, horses)) return this.syncCacheIndicator();
    let front = Infinity;
    for (const a of actors) front = Math.min(front, a.frame);
    for (const h of horses) front = Math.min(front, h.frame);
    const dur = s.project.duration;
    if (!(front >= 0) || front >= dur || this.simCache.isFull) return this.syncCacheIndicator();
    this.bgFilling = true;
    const t0 = performance.now();
    // jatah waktu per loop: kecil sesaat setelah input, lebih besar bila user benar-benar diam (>2 s)
    const budget = t0 - this.lastInputAt > 2000 ? 40 : 12;
    try {
      while (front < dur && performance.now() - t0 < budget && !this.simCache.isFull) {
        this.advanceAllSlotsToFrame(front + 1);
        front++;
      }
    } finally {
      this.bgFilling = false;
    }
    this.replayFrame = target;
    this.syncCacheIndicator();
  }

  /** Indikator "sudah ter-cache sampai frame X" untuk timeline (UI diberi tahu maksimal 1×/detik). */
  private syncCacheIndicator() {
    const up = this.simCache.cachedUpTo;
    if (up === this.session.simCachedUpTo) return;
    const now = performance.now();
    const big = up < this.session.simCachedUpTo; // dikosongkan (edit) → langsung tampil
    this.session.simCachedUpTo = up;
    if (big || now - this.lastCacheNotify > 1000) {
      this.lastCacheNotify = now;
      if (!this.session.playing) this.session.notify();
    }
  }

  /** Rekam state tampilan frame `frame` ke cache (dipanggil tepat setelah frame itu disimulasikan). */
  private recordSimCache(frame: number) {
    const actors = [...this.slots.values()];
    if (actors.length === 0 && this.horseSlots.size === 0) return;
    const sample = actors[0]?.actions.curWorldPose;
    if (!sample) return;
    this.simCache.record(
      frame,
      actors,
      [...this.horseSlots.values()],
      (c) => {
        const s = c as StageActorSlot;
        const h = this.findBoundHorseForActor(s.id);
        if (h && h.mountCtrl.isActive) return h.mountCtrl.curRiderPose;
        if (s.actions.state !== 'grounded') return s.actions.curWorldPose;
        return null;
      },
      sample,
    );
  }

  private advanceAllSlotsToFrame(targetIntFrame: number) {
    const slotList = [...this.slots.values()];
    const horseList = [...this.horseSlots.values()];
    if (slotList.length === 0 && horseList.length === 0) return;

    let needRebuild = false;
    for (const a of slotList) {
      if (targetIntFrame < a.frame || a.frame < 0) {
        needRebuild = true;
        break;
      }
    }
    if (!needRebuild) {
      for (const h of horseList) {
        if (targetIntFrame < h.frame || h.frame < 0) {
          needRebuild = true;
          break;
        }
      }
    }

    const projSeed = hashStageSeed(this.session.project.id);
    if (needRebuild) {
      this.actorHistory.clear();
      const origRand = Math.random;
      Math.random = mulberry32(projSeed);
      try {
        for (const a of slotList) this.rebuildSlot(a);
        for (const h of horseList) this.rebuildHorseSlot(h);
        // Pasang penunggang awal (`initialRider`) duduk mantap di pelana pada frame 0!
        for (const h of horseList) {
          if (h.spec.initialRider) {
            const rider = this.slots.get(h.spec.initialRider);
            if (rider) {
              h.riderId = rider.id;
              h.mountCtrl.setMountedImmediate(rider.loco, rider.rig, rider.actions, h.loco, h.model);
            }
          }
        }
        this.recordActorHistoryFrame(0);
      } finally {
        Math.random = origRand;
      }
    }

    if (targetIntFrame === 0) {
      for (const a of slotList) {
        const bk0 = this.findActiveBaked(a, 0);
        if (bk0?.baked) {
          sampleBakedClip(bk0.baked, 0, a.actions.curWorldPose);
          copyWorldPose(a.actions.prevWorldPose, a.actions.curWorldPose);
          a.actions.syncLocoRootToWorldPose(a.actions.curWorldPose);
          writeWorldPoseToRig(a.actions.curWorldPose, a.loco, a.rig);
        }
      }
      for (const h of horseList) h.loco.applyToModel(h.model, 1);
      this.recordActorHistoryFrame(0);
      this.recordSimCache(0);
      return;
    }
    if (needRebuild) this.recordSimCache(0);

    let minFrame = Infinity;
    for (const a of slotList) if (a.frame < minFrame) minFrame = a.frame;
    for (const h of horseList) if (h.frame < minFrame) minFrame = h.frame;

    const origRand = Math.random;
    try {
      for (let f = minFrame; f < targetIntFrame; f++) {
        Math.random = mulberry32((projSeed ^ Math.imul(f + 1, 2654435761)) >>> 0);
        if (horseList.length === 0) {
          for (const a of slotList) {
            if (a.frame <= f) this.stepSlotSingleFrame(a, f, targetIntFrame);
          }
          this.recordActorHistoryFrame(f + 1, true);
          if (FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 12) this.recordSimCache(f + 1);
        } else {
          this.stepCombinedFrameWithHorses(slotList, horseList, f, targetIntFrame);
          this.recordActorHistoryFrame(f + 1, FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 12);
          if (FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 12) this.recordSimCache(f + 1);
        }
      }
    } finally {
      Math.random = origRand;
    }
  }

  /**
   * Simulasi sinkron 1 frame (5 tick × 120Hz) untuk seluruh aktor manusia DAN kuda bersamaan,
   * sehingga Naik Kuda, Turun Kuda, Lompat, Sliding Stop, Ragdoll Kuda + Ejeksi Penunggang, & Bangun Biomekanis 100% deterministik!
   */
  /** Laju waktu simulasi di frame f (slow-motion dari `aiStage.timeWarp`). */
  private timeRate(f: number) {
    // slow-mo / speed ramp milik user (dengan ramp & kurva), fallback format lama aiStage.timeWarp
    return rateAt(warpsOf(this.session.project), f + 0.5);
  }

  /** Posisi peluru (aktor virtual 'bullet') pada frame tertentu. */
  private bulletAt(exactFrame: number): ActorPoseSample | null {
    const fx = (this.session.project.aiStage.fx ?? []).find((q) => q.kind === 'bullet');
    if (!fx || fx.kind !== 'bullet') return null;
    const muzzle = (fr: number) => {
      const o = this.locateActor(fx.from, fr);
      if (!o) return null;
      const fx_ = Math.sin(o.headingRad), fz = Math.cos(o.headingRad);
      return { x: o.x - fx_ * 0.5 - fz * 0.55, y: o.y + 2.08, z: o.z - fz * 0.5 + fx_ * 0.55 };
    };
    const hit = (fr: number) => {
      const t = this.locateActor(fx.to, fr);
      if (!t) return null;
      return { x: t.x + Math.sin(t.headingRad) * 0.85, y: t.y + 1.35, z: t.z + Math.cos(t.headingRad) * 0.85 };
    };
    const o = muzzle(Math.min(exactFrame, fx.f0));
    const h = hit(Math.min(exactFrame, fx.f1));
    if (!o || !h) return null;
    const u = Math.max(0, Math.min(1, (exactFrame - fx.f0) / Math.max(1e-3, fx.f1 - fx.f0)));
    const p = { x: o.x + (h.x - o.x) * u, y: o.y + (h.y - o.y) * u, z: o.z + (h.z - o.z) * u };
    return { x: p.x, y: p.y, z: p.z, headingRad: Math.atan2(h.x - o.x, h.z - o.z), scale: 1 };
  }

  private bulletMesh: THREE.Group | null = null;
  private updateBulletMesh(exactFrame: number) {
    // pintu geser (FX): posisi deterministik menurut frame → aman saat scrubbing
    for (const d of this.session.project.aiStage.fx ?? []) {
      if (d.kind !== 'slideDoor') continue;
      const o = this.engine.scene.getObjectByName(d.name);
      if (!o) continue;
      if (o.userData.baseZ === undefined) o.userData.baseZ = o.position.z;
      const u = Math.max(0, Math.min(1, (exactFrame - d.f0) / Math.max(1, d.f1 - d.f0)));
      const e = u * u * (3 - 2 * u);
      o.position.z = o.userData.baseZ + d.dz * e;
    }
    const fx = (this.session.project.aiStage.fx ?? []).find((q) => q.kind === 'bullet');
    const on = !!fx && exactFrame >= fx.f0 && exactFrame <= fx.f1;
    if (!on) {
      if (this.bulletMesh) this.bulletMesh.visible = false;
      return;
    }
    if (!this.bulletMesh) {
      const g = new THREE.Group();
      const slug = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), new THREE.MeshStandardMaterial({ color: 0xc8a24a, metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08 }));
      slug.rotation.x = Math.PI / 2;
      const trail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.0, 1.4, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.55, depthWrite: false })
      );
      trail.rotation.x = -Math.PI / 2;
      trail.position.z = -0.72;
      g.add(slug, trail);
      this.engine.scene.add(g);
      this.bulletMesh = g;
    }
    const b = this.bulletAt(exactFrame);
    if (!b) return;
    this.bulletMesh.visible = true;
    this.bulletMesh.position.set(b.x, b.y, b.z);
    this.bulletMesh.rotation.set(0, b.headingRad, 0);
  }

  private stepCombinedFrameWithHorses(
    slotList: StageActorSlot[],
    horseList: StageHorseSlot[],
    f: number,
    targetIntFrame: number
  ) {
    const DT = FIXED_DT * this.timeRate(f);
    // 1) Dispatch event kuda pada frame `f`
    for (const h of horseList) {
      if (h.frame > f) continue;
      const hm = h.moveMap.get(f);
      if (hm) {
        if (hm.speed <= 0.05) {
          h.activeDirectMove = null;
          h.loco.stopCommand();
          h.mountCtrl.setSpurState(false);
        } else if (hm.directVelocity) {
          h.activeDirectMove = hm;
          h.mountCtrl.setSpurState(!!hm.spur);
          if (hm.spur) h.mountCtrl.triggerSpurBurst();
        } else {
          h.activeDirectMove = null;
          if (hm.path?.length) {
            h.loco.followPath([
              { x: hm.x, z: hm.z, v: hm.speed, exit: hm.exitSpeed ?? 0 },
              ...hm.path.map(([x, z, v, exit]) => ({ x, z, v, exit })),
            ]);
          } else {
            h.loco.moveTo(hm.x, hm.z, hm.speed, 0.65, hm.exitSpeed ?? 0);
          }
          h.mountCtrl.setSpurState(!!hm.spur);
          if (hm.spur) h.mountCtrl.triggerSpurBurst();
        }
      }
      const ha = h.actionMap.get(f);
      if (ha) {
        if (ha.action === 'stop') {
          h.activeDirectMove = null;
          h.loco.stopCommand();
        } else if (ha.action === 'rear') {
          h.activeDirectMove = null;
          h.loco.stopCommand();
          h.loco.vx = 0;
          h.loco.vz = 0;
          h.loco.speed = 0;
          h.loco.triggerSpaceAction();
        } else if (ha.action === 'jump') {
          h.loco.triggerSpaceAction();
        } else if (ha.action === 'slidingStop') {
          h.activeDirectMove = null;
          h.loco.triggerSlidingStop(ha.normalX ?? 0);
        } else if (ha.action === 'ragdoll') {
          h.activeDirectMove = null;
          h.loco.triggerRagdoll(ha.normalX ?? 0, ha.normalZ ?? 0);
        }
      }
    }

    // 2) Dispatch event manusia (`mount`, `dismount`, `move`, `jump`, `ragdoll`, `pose`) pada frame `f`
    const skipBaked = new Set<string>();
    for (const a of slotList) {
      if (a.frame > f) continue;
      const bk = this.findActiveBaked(a, f);
      if (bk?.baked) {
        skipBaked.add(a.id);
        this.stepSlotSingleFrame(a, f, targetIntFrame);
        continue;
      }

      const mk = a.mountMap.get(f);
      if (mk) {
        const h = this.horseSlots.get(mk.horse);
        if (h) {
          h.riderId = a.id;
          h.loco.applyToModel(h.model, 1);
          if (mk.mode === 'immediate') {
            h.mountCtrl.setMountedImmediate(a.loco, a.rig, a.actions, h.loco, h.model);
          } else {
            h.mountCtrl.tryMount(a.loco, a.actions, h.loco, h.model, mk.mode === 'running');
          }
        }
      }

      const dk = a.dismountMap.get(f);
      if (dk) {
        const h = this.horseSlots.get(dk.horse);
        if (h && h.riderId === a.id) {
          h.mountCtrl.forceNextDismountVariant = dk.variant ?? null;
          h.mountCtrl.tryDismount(h.loco, this.engine.terrain, !!dk.hasThrottle, !!dk.isBraking);
        }
      }

      const boundH = this.findBoundHorseForActor(a.id);
      const isRidingOrApproaching = !!boundH && (boundH.mountCtrl.isActive || boundH.mountCtrl.isApproaching);
      if (!isRidingOrApproaching) {
        directWalk(a, f);
        const jk = a.jumpMap.get(f);
        if (jk) a.actions.triggerJump({ height: jk.height, power: jk.power, toX: jk.toX, toZ: jk.toZ });
        const rk = a.ragdollMap.get(f);
        if (rk && !rk.baked) {
          a.actions.config.autoRevive = rk.includeRevive;
          a.actions.config.autoReviveFatal = rk.includeRevive && !!rk.fatal;
          a.actions.config.autoReviveDelay = rk.reviveDelay ?? 0.75;
          const wp = a.actions.curWorldPose;
          a.actions.applyImpact({
            vx: rk.impulse[0],
            vy: rk.impulse[1],
            vz: rk.impulse[2],
            hitPoint: rk.hitPointOffset
              ? [wp.pelvis.x + rk.hitPointOffset[0], wp.pelvis.y + rk.hitPointOffset[1], wp.pelvis.z + rk.hitPointOffset[2]]
              : undefined,
            forceRagdoll: true,
            fatal: rk.fatal,
          });
        }
      }

      const pNext = a.gestures.get(f + 1);
      let exprChanged = false;
      if (pNext) {
        exprChanged = pNext.expression !== a.curActing.expression;
        if (pNext.pose !== a.curActing.pose) a.poseStartFrame = f + 1;
        a.curActing = pNext;
      }
      const nearTarget = FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 12;
      if (nearTarget) {
        const aiming = a.curActing.pose === 'aim' || a.curActing.pose === 'aimFwd';
        a.view.gunVisible = aiming;
        if (!boundH || !boundH.mountCtrl.isActive) {
          a.grip = this.poseGrip(a, f + 1);
          applyRigActing(a, this.slots.values(), f + 1, (f + 1) / FPS, exprChanged);
        } else {
          boundH.mountCtrl.aimTarget = aiming ? 1 : 0;
          if (aiming) boundH.mountCtrl.aimForward = a.curActing.pose === 'aimFwd';
          boundH.mountCtrl.gazeYaw = a.curActing.head;
          boundH.mountCtrl.gazePitch = a.curActing.pitch ?? 0;
          a.rig.face.setExpression(a.curActing.expression, 1, (f + 1) / FPS);
        }
      }
    }

    const nearTarget = FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 12;

    // 3) Jalankan 5 sub-tick 120Hz tersinkron (Kuda -> Ejeksi Ragdoll -> Penunggang / Manusia)
    for (let tick = 1; tick <= 5; tick++) {
      const tSec = (f + tick / 5) / FPS;
      for (const h of horseList) {
        if (h.frame > f) continue;
        if (h.activeDirectMove && !h.mountCtrl.isHorseControlLocked && !h.loco.isRagdolling) {
          const dx = h.activeDirectMove.x - h.loco.x;
          const dz = h.activeDirectMove.z - h.loco.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.1) {
            h.activeDirectMove = null;
            h.loco.stopCommand();
            h.mountCtrl.setSpurState(false);
          } else {
            h.loco.setVelocityCommand((dx / dist) * h.activeDirectMove.speed, (dz / dist) * h.activeDirectMove.speed);
          }
        }
        h.loco.step(DT);
        if (!this.bgFilling && (FILM_FULL_FIDELITY || f + 1 >= targetIntFrame - 48)) {
          const dustTel = h.loco.getDustTelemetry();
          h.dust.updateFromHorse(
            DT,
            h.loco.curSnap.hooves,
            h.loco.vx,
            h.loco.vz,
            dustTel.slideIntensity,
            dustTel.brakeIntensity,
            dustTel.gallopIntensity
          );
        }
        if (h.loco.justEnteredRagdoll) {
          h.loco.justEnteredRagdoll = false;
          if (h.riderId && h.mountCtrl.isActive) {
            const rider = this.slots.get(h.riderId);
            if (rider) {
              // Pastikan curRiderPose segar tepat pada tick crash meski sedang fast-seek!
              h.loco.applyToModel(h.model, 1);
              h.mountCtrl.step(DT, rider.loco, rider.rig, rider.actions, h.loco, h.model, h.loco.heading + Math.PI);
              const p = h.mountCtrl.curRiderPose;
              const rGround = this.engine.terrain.heightAt(p.pelvis.x, p.pelvis.z, h.loco.groundY);
              h.mountCtrl.forceUnmounted(h.loco);
              h.riderId = null;
              rider.loco.handoffFromExternal({
                x: p.pelvis.x,
                z: p.pelvis.z,
                y: rGround,
                vx: h.loco.ragdollCrashPreVx,
                vz: h.loco.ragdollCrashPreVz,
                heading: h.loco.heading,
                leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
                rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
              });
              rider.actions.state = 'grounded';
              copyWorldPose(rider.actions.curWorldPose, p);
              copyWorldPose(rider.actions.prevWorldPose, p);
              writeWorldPoseToRig(p, rider.loco, rider.rig);
              rider.actions.applyImpact({ vx: 0, vy: 0, vz: 0, forceRagdoll: true });
            }
          }
        }
      }

      for (const a of slotList) {
        if (a.frame > f || skipBaked.has(a.id)) continue;
        const h = this.findBoundHorseForActor(a.id);
        if (h && h.mountCtrl.isActive) {
          // Saat fast-forward jauh dari target frame dan penunggang sekadar duduk tenang (`mounted`),
          // lewati `applyToModel` + IK lengan/kaki penuh — cukup ikuti posisi & heading kuda (10× lebih cepat saat scrub!)
          if (!nearTarget && h.mountCtrl.state === 'mounted') {
            a.loco.x = h.loco.x;
            a.loco.z = h.loco.z;
            a.loco.groundS.value = h.loco.groundY;
            a.loco.heading = h.loco.heading;
            a.loco.vx = h.loco.vx;
            a.loco.vz = h.loco.vz;
          } else {
            h.loco.applyToModel(h.model, 1);
            h.mountCtrl.step(DT, a.loco, a.rig, a.actions, h.loco, h.model, h.loco.heading + Math.PI);
            if (h.mountCtrl.state === 'unmounted') {
              h.riderId = null;
            }
          }
        } else {
          a.actions.step(DT, undefined, tSec);
          if (h && h.mountCtrl.isApproaching) {
            h.loco.applyToModel(h.model, 1);
            const started = h.mountCtrl.stepApproach(DT, a.loco, a.actions, h.loco, h.model, this.engine.terrain);
            if (started && h.mountCtrl.isActive) {
              h.mountCtrl.step(DT, a.loco, a.rig, a.actions, h.loco, h.model, h.loco.heading + Math.PI);
            }
          }
        }
      }
    }

    for (const a of slotList) {
      if (a.frame > f || skipBaked.has(a.id)) continue;
      if (nearTarget) {
        const h = this.findBoundHorseForActor(a.id);
        if (h?.mountCtrl.isActive || a.actions.state !== 'grounded') {
          a.rig.face.sampleAt((f + 1) / FPS);
        }
      }
      a.frame = f + 1;
    }
    for (const h of horseList) {
      if (h.frame > f) continue;
      if (nearTarget) h.loco.applyToModel(h.model, 1);
      h.frame = f + 1;
    }
  }

  private syncStageActors(forceRebuild: boolean) {
    const proj = this.session.project;
    const actors = proj.aiStage.actors;
    const keys = proj.aiStage.keys;

    for (const [id, slot] of this.slots) {
      if (actors.find((x) => x.id === id)?.character === slot.spec.character) continue;
      this.engine.scene.remove(slot.view.group);
      disposeTree(slot.view.group);
      this.slots.delete(id);
      this.simCache.invalidate();
    }

    for (const spec of actors) {
      let a = this.slots.get(spec.id);
      const moves = keys.filter((k): k is Move => k.kind === 'move' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const poses = keys.filter((k): k is PoseKey => k.kind === 'pose' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const lines = keys.filter((k): k is Line => k.kind === 'line' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const jumps = keys.filter((k): k is JumpKey => k.kind === 'jump' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const ragdolls = keys.filter((k): k is RagdollKey => k.kind === 'ragdoll' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const mounts = keys.filter((k): k is MountKey => k.kind === 'mount' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const dismounts = keys.filter((k): k is DismountKey => k.kind === 'dismount' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);

      const sig = JSON.stringify([
        spec,
        moves,
        poses,
        lines,
        jumps,
        mounts,
        dismounts,
        ragdolls.map((r) => [r.id, r.frame, r.impulse, r.includeRevive, r.reviveDelay, r.fatal, r.baked?.durationFrames]),
      ]);

      if (!a) {
        const view = new StickmanView();
        view.setTheme(this.engine.settings.theme);
        const look = findLook(spec.character);
        const wardrobe = look ? new Wardrobe(look, view) : undefined;
        pruneTinyShadowCasters(view.group, 0.1);
        this.engine.scene.add(view.group);
        const loco = new Locomotion(this.engine.terrain);
        const rig = new Rig(loco);
        const actions = new ActionMachine(loco, rig);
        a = {
          id: spec.id,
          spec,
          wardrobe,
          view,
          loco,
          rig,
          actions,
          scale: look?.scale ?? 1,
          lookSig: lookSignature(spec.character),
          frame: -1,
          signature: '',
          curActing: spec,
          poseStartFrame: 0,
          targetHeadingRad: spec.heading * rad,
          moves,
          poses,
          lines,
          jumps,
          ragdolls,
          mounts,
          dismounts,
          commands: new Map(),
          gestures: new Map(),
          jumpMap: new Map(),
          ragdollMap: new Map(),
          mountMap: new Map(),
          dismountMap: new Map(),
        };
        this.slots.set(spec.id, a);
      }

      const lookSig = lookSignature(spec.character);
      if (a.lookSig !== lookSig) {
        // aset pemeran diganti / diubah: tukar view + kostum, fisika & posisi tetap
        const look = findLook(spec.character);
        const old = a.view;
        const view = new StickmanView();
        view.setTheme(this.engine.settings.theme);
        a.wardrobe = look ? new Wardrobe(look, view) : undefined;
        pruneTinyShadowCasters(view.group, 0.1);
        view.group.visible = old.group.visible;
        this.engine.scene.remove(old.group);
        disposeTree(old.group);
        this.engine.scene.add(view.group);
        a.view = view;
        a.scale = look?.scale ?? 1;
        a.lookSig = lookSig;
        this.simCache.invalidate();
        a.frame = -1;
      }

      if (sig !== a.signature || forceRebuild) {
        this.simCache.invalidate();
        a.spec = spec;
        a.moves = moves;
        a.poses = poses;
        a.lines = lines;
        a.jumps = jumps;
        a.ragdolls = ragdolls;
        a.mounts = mounts;
        a.dismounts = dismounts;
        a.signature = sig;
        a.commands = new Map();
        let begin = 0;
        for (const m of moves) {
          if (m.frame > 0) a.commands.set(begin, m);
          begin = m.frame;
        }
        a.gestures = new Map(poses.map((p) => [p.frame, p]));
        a.jumpMap = new Map(jumps.map((j) => [j.frame, j]));
        a.ragdollMap = new Map(ragdolls.map((r) => [r.frame, r]));
        a.mountMap = new Map(mounts.map((m) => [m.frame, m]));
        a.dismountMap = new Map(dismounts.map((d) => [d.frame, d]));
        a.frame = -1;
      }
    }

    // Sinkronisasi Aktor Kuda Panggung (`proj.aiStage.horses`)
    const horses = proj.aiStage.horses ?? [];
    for (const [id, hSlot] of this.horseSlots) {
      if (horses.some((x) => x.id === id)) continue;
      this.engine.scene.remove(hSlot.model.group);
      disposeTree(hSlot.model.group);
      this.engine.scene.remove(hSlot.dust.group);
      hSlot.dust.dispose();
      this.horseSlots.delete(id);
      this.simCache.invalidate();
    }

    for (const hSpec of horses) {
      let h = this.horseSlots.get(hSpec.id);
      const hMoves = keys.filter((k): k is HorseMoveKey => k.kind === 'horseMove' && k.horse === hSpec.id).sort((x, y) => x.frame - y.frame);
      const hActions = keys.filter((k): k is HorseActionKey => k.kind === 'horseAction' && k.horse === hSpec.id).sort((x, y) => x.frame - y.frame);
      const sig = JSON.stringify([hSpec, hMoves, hActions]);

      if (!h) {
        const model = new HorseModel();
        model.setCoat(hSpec.coat);
        model.setTack(hSpec.tack ?? DEFAULT_HORSE_TACK);
        model.setHair(hSpec.hair ?? DEFAULT_HORSE_HAIR);
        model.setTheme(this.engine.settings.theme);
        pruneTinyShadowCasters(model.group);
        this.engine.scene.add(model.group);
        const loco = new HorseLocomotion(this.engine.terrain);
        loco.autonomousRoam = false;
        // persona idle unik per kuda (deterministik dari id)
        loco.setIdlePersona((hashStageSeed(hSpec.id) % 100000) / 100000);
        const mountCtrl = new HorseMountController();
        const dust = new HorseDustVFX();
        dust.setTheme(this.engine.settings.theme);
        this.engine.scene.add(dust.group);
        h = {
          id: hSpec.id,
          spec: hSpec,
          loco,
          model,
          mountCtrl,
          dust,
          riderId: null,
          activeDirectMove: null,
          frame: -1,
          signature: '',
          moves: hMoves,
          actions: hActions,
          moveMap: new Map(),
          actionMap: new Map(),
        };
        this.horseSlots.set(hSpec.id, h);
      }

      if (sig !== h.signature || forceRebuild) {
        this.simCache.invalidate();
        if (h.model.getCoat() !== hSpec.coat) h.model.setCoat(hSpec.coat);
        h.model.setTack(hSpec.tack ?? DEFAULT_HORSE_TACK);
        h.model.setHair(hSpec.hair ?? DEFAULT_HORSE_HAIR);
        h.spec = hSpec;
        h.moves = hMoves;
        h.actions = hActions;
        h.moveMap = new Map(hMoves.map((m) => [m.frame, m]));
        h.actionMap = new Map(hActions.map((ac) => [ac.frame, ac]));
        h.signature = sig;
        h.frame = -1;
      }
    }
  }

  private voiceClipCache: { keysRef: unknown; projectId: string; clips: PreviewClip[] } | null = null;

  /** Track suara dialog: kumpulkan klip `line.voice` scene aktif lalu sinkronkan ke waktu playhead. */
  private syncVoiceTrack() {
    const proj = this.session.project;
    const keys = proj.aiStage.keys;
    if (!this.voiceClipCache || this.voiceClipCache.keysRef !== keys || this.voiceClipCache.projectId !== proj.id) {
      const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
      const clips: PreviewClip[] = keys
        .filter((k): k is Line => k.kind === 'line' && !!k.voice)
        .map((k) => ({
          key: `${proj.id}:${k.id}`,
          url: base + k.voice!.src.replace(/^\/+/, ''),
          startSec: k.frame / FPS,
          duration: k.voice!.duration,
          gain: k.voice!.gain ?? 1,
        }));
      if (proj.previewRecordedMix) {
        for (const track of proj.aiStage.music ?? []) {
          clips.push({
            key: proj.id + ':mix:' + clips.length, url: base + track.url.replace(/^\/+/, ''),
            startSec: track.f0 / FPS, duration: (track.f1 - track.f0) / FPS, gain: track.gain,
          });
        }
      }
      if (proj.cameraWind) {
        // Warm up the buffer before playback. Re-evaluate camera edits on the next play or seek.
        cameraWindBuffer(proj);
        clips.unshift({
          key: proj.id + ':camera-wind', buffer: () => cameraWindBuffer(proj),
          startSec: 0, duration: proj.duration / FPS, gain: proj.cameraWind,
        });
      }
      this.voiceClipCache = { keysRef: keys, projectId: proj.id, clips };
      this.cinemaAudio.stopAllVoices();
      if (clips.length) this.cinemaAudio.preloadVoices(clips.flatMap((c) => 'url' in c ? [c.url] : []));
    }
    this.cinemaAudio.syncVoices(
      this.session.playing,
      this.session.muted,
      this.session.exactFrame / FPS,
      this.voiceClipCache.clips
    );
  }

  private playSoundEffect(sound: Sound, gain = 0.85) {
    this.cinemaAudio.triggerCue(sound, gain, this.session.muted);
  }

  /* ═══════════════════════ SIKLUS FRAME ENGINE ═══════════════════════ */

  /** Job render film aktif (frame-baked). */
  renderJob: FilmRenderJob | null = null;

  /** Mulai render film deterministik ke `renders/<job>/<job>.mp4` (butuh dev server Vite). */
  async startFilmRender(opts: FilmRenderOptions): Promise<FilmRenderJob> {
    if (this.renderJob && (this.renderJob.state === 'rendering' || this.renderJob.state === 'audio' || this.renderJob.state === 'encoding')) {
      throw new Error('Masih ada render yang berjalan.');
    }
    this.session.pause();
    await this.engine.world.ready;
    const job = new FilmRenderJob(this.session, opts);
    await job.start();
    this.session.studioMode = 'animate';
    this.session.viewMode = 'viewfinder';
    this.cinemaAudio.stopAllVoices();
    this.engine.fixedRenderDt = 1 / FPS;
    this.engine.setRenderOverride(job.innerSize());
    this.engine.onAfterRender = (canvas) => job.onAfterRender(canvas);
    const off = job.subscribe(() => {
      this.session.notify();
      if (job.state !== 'rendering') {
        this.engine.onAfterRender = null;
        this.engine.fixedRenderDt = null;
        this.engine.setRenderOverride(null);
        if (job.state === 'done' || job.state === 'error' || job.state === 'cancelled') off();
      }
    });
    this.renderJob = job;
    this.session.notify();
    return job;
  }

  /* ───────── Eyedropper & target mesh ───────── */
  /** Kamera yang sedang menggambar viewport (untuk raycast eyedropper). */
  private pickCamera: THREE.Camera | null = null;

  private ownerRoot(id: string): THREE.Object3D | null {
    // target objek dunia (kendaraan, bangunan, properti…): `world:<nama objek induk unik>`
    if (id.startsWith('world:')) return this.engine.scene.getObjectByName(id.slice(6)) ?? null;
    return this.slots.get(id)?.view.group ?? this.horseSlots.get(id)?.model.group ?? null;
  }
  /** Pose objek dunia (`world:…`) di frame yang sedang tampil — dipakai sebagai "aktor" untuk Track To / Focus. */
  private locateWorld(id: string): ActorPoseSample | null {
    const r = this.ownerRoot(id);
    if (!r) return null;
    r.updateWorldMatrix(true, false);
    const p = r.getWorldPosition(new THREE.Vector3());
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return null;
    const f = new THREE.Vector3(0, 0, 1).transformDirection(r.matrixWorld);
    const headingRad = Number.isFinite(f.x) && Number.isFinite(f.z) ? Math.atan2(f.x, f.z) : 0;
    return { x: p.x, y: p.y, z: p.z, headingRad, scale: 1 };
  }
  private resolvePart(id: string, part: string): THREE.Object3D | null {
    let o: THREE.Object3D | null | undefined = this.ownerRoot(id);
    const path = part.split('@')[0];
    if (path === '') return o ?? null;
    for (const s of path.split('.')) {
      if (!o) return null;
      o = o.children[Number(s)];
    }
    return o ?? null;
  }
  /**
   * Posisi dunia mesh target. Frame yang sedang tampil → posisi mesh sesungguhnya; frame lain (jalur kamera, dsb.)
   * → offset mesh relatif aktor saat ini dibawa ke pose aktor di frame itu (perkiraan).
   */
  private locatePart(id: string, part: string, frame: number, root: ActorPoseSample): [number, number, number] | null {
    const o = this.resolvePart(id, part);
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    // `jalur@x,y,z` = titik persis yang diklik, dalam koordinat lokal mesh → ikut gerak/rotasi mesh itu
    const at = part.split('@')[1]?.split(',').map(Number);
    const w =
      at && at.length === 3 && at.every(Number.isFinite)
        ? o.localToWorld(new THREE.Vector3(at[0], at[1], at[2]))
        : o.getWorldPosition(new THREE.Vector3());
    if (Math.abs(frame - this.session.exactFrame) < 0.51) return [w.x, w.y, w.z];
    const now = this.locateActor(id, this.session.exactFrame);
    if (!now) return [w.x, w.y, w.z];
    const dx = w.x - now.x;
    const dz = w.z - now.z;
    const a = root.headingRad - now.headingRad;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return [root.x + dx * c + dz * sn, root.y + (w.y - now.y), root.z - dx * sn + dz * c];
  }
  /** Nama bagian mesh yang mudah dibaca (mis. "Tangan kanan"); mesh tanpa nama → nama bagian induk terdekat. */
  partLabel(id: string, part: string): string {
    const o = this.resolvePart(id, part);
    if (!o) return `mesh ${part}`;
    if (id.startsWith('world:')) {
      const root = id.slice(6).replace(/_/g, ' ');
      let cur: THREE.Object3D | null = o;
      while (cur && !cur.name && cur.parent) cur = cur.parent;
      const sub = cur && cur.name && cur.name !== id.slice(6) ? cur.name.replace(/_/g, ' ') : '';
      return sub ? `${root} › ${sub}` : root;
    }
    const slot = this.slots.get(id);
    if (!slot) return `bagian ${part}`;
    const v = slot.view;
    const names = new Map<THREE.Object3D, string>();
    const side = ['kiri', 'kanan'];
    const arr = (list: THREE.Object3D[], label: string) => list.forEach((m, i) => names.set(m, `${label} ${side[i] ?? i}`));
    arr(v.hands, 'Tangan');
    arr(v.handOutlines, 'Tangan');
    arr(v.fore, 'Lengan bawah');
    arr(v.upper, 'Lengan atas');
    arr(v.elbows, 'Siku');
    arr(v.shoulders, 'Bahu');
    arr(v.thigh, 'Paha');
    arr(v.shin, 'Betis');
    arr(v.knees, 'Lutut');
    arr(v.foot, 'Kaki');
    arr(v.ankles, 'Pergelangan kaki');
    arr(v.toes, 'Ujung kaki');
    arr(v.heels, 'Tumit');
    arr(v.hips, 'Pinggul');
    for (const [m, n] of [
      [v.headBall, 'Kepala'], [v.headOutline, 'Kepala'], [v.headGroup, 'Kepala'], [v.torsoCyl, 'Badan'], [v.torsoOutCyl, 'Badan'],
      [v.chestCap, 'Dada'], [v.chestOutCap, 'Dada'], [v.pelvisCap, 'Panggul'], [v.pelvisOutCap, 'Panggul'], [v.gun, 'Pistol'],
    ] as Array<[THREE.Object3D, string]>) names.set(m, n);
    let cur: THREE.Object3D | null = o;
    while (cur && cur !== v.group) {
      const n = names.get(cur);
      if (n) return cur === o ? n : `${n} (aksesori)`;
      cur = cur.parent;
    }
    return o.name === 'WardrobeMerged' ? 'Kostum' : o.name || `mesh ${part}`;
  }
  /**
   * Klik eyedropper: raycast ke SEMUA mesh terlihat di scene (aktor, kuda, kendaraan, bangunan, properti) → mesh
   * terdepan. Aktor/kuda → (id aktor, jalur indeks anak). Objek lain → (`world:<nama induk unik terdekat>`, jalur).
   */
  private pickPartAt(ndc: THREE.Vector2): { id: string; part: string } | null {
    const cam = this.pickCamera ?? this.engine.cam.camera;
    this.raycaster.setFromCamera(ndc, cam);
    const owners: Array<[string, THREE.Object3D]> = [
      ...[...this.slots].map(([id, s]): [string, THREE.Object3D] => [id, s.view.group]),
      ...[...this.horseSlots].map(([id, h]): [string, THREE.Object3D] => [id, h.model.group]),
    ];
    const targets: THREE.Object3D[] = [];
    const excl = new Set<THREE.Object3D>();
    for (const s of this.slots.values()) excl.add(s.view.contactShadow).add(s.view.selectRing);
    const helpers = this.camManager.helperGroup;
    this.engine.scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || excl.has(o)) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.some((mt) => mt && (mt.side === THREE.BackSide || (mt.transparent && mt.opacity < 0.05)))) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === helpers) return;
      targets.push(o);
    });
    const rawHits = this.raycaster
      .intersectObjects(targets, false)
      .filter((h) => Number.isFinite(h.distance) && Number.isFinite(h.point.x) && Number.isFinite(h.point.y) && Number.isFinite(h.point.z));
    rawHits.sort((a, b) => a.distance - b.distance);
    const hit = rawHits[0];
    if (!hit) return null;
    // titik klik dalam koordinat lokal mesh — tanpa objek bantu di scene
    hit.object.updateWorldMatrix(true, false);
    const lp = hit.object.worldToLocal(hit.point.clone());
    const at = `@${lp.x.toFixed(3)},${lp.y.toFixed(3)},${lp.z.toFixed(3)}`;
    for (const [id, g] of owners) {
      const idx: number[] = [];
      let cur: THREE.Object3D | null = hit.object;
      while (cur && cur !== g) {
        const p: THREE.Object3D | null = cur.parent;
        if (!p) break;
        idx.unshift(p.children.indexOf(cur));
        cur = p;
      }
      if (cur === g) return { id, part: `${idx.join('.')}${at}` };
    }
    // objek dunia: induk BERNAMA & UNIK terdekat dari mesh yang terkena (mis. `Excavator_EX03`)
    const scene = this.engine.scene;
    for (let anc: THREE.Object3D | null = hit.object; anc && anc !== scene; anc = anc.parent) {
      if (!anc.name || scene.getObjectByName(anc.name) !== anc) continue;
      const idx: number[] = [];
      for (let cur: THREE.Object3D = hit.object; cur !== anc; ) {
        const p = cur.parent;
        if (!p) return null;
        idx.unshift(p.children.indexOf(cur));
        cur = p;
      }
      return { id: `world:${anc.name}`, part: `${idx.join('.')}${at}` };
    }
    return null;
  }

  /* ───────── Spectator Positioning ───────── */
  private specKeys = new Set<string>();
  private specLast = 0;
  private specMoving = false;
  /**
   * W/S maju-mundur (horizontal searah bidikan), A/D geser kiri-kanan, Space / E = naik, Alt / Q = turun,
   * Shift = 4× lebih cepat.
   * Menggerakkan kamera shot aktif lewat `updateCameraTransform` → ikut aturan Record/pratinjau; tidak pernah saat play.
   */
  private spectatorStep(now: number) {
    const s = this.session;
    const dt = this.specLast ? Math.min(0.1, (now - this.specLast) / 1000) : 0;
    this.specLast = now;
    const k = this.specKeys;
    const fwd = (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0);
    const right = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
    const up = (k.has('e') || k.has('space') ? 1 : 0) - (k.has('q') || k.has('alt') ? 1 : 0);
    const active = s.spectatorPositioning && s.studioMode === 'animate' && s.viewMode === 'viewfinder' && !s.playing;
    if (!active || (!fwd && !right && !up) || dt <= 0) {
      this.specMoving = false;
      return;
    }
    const cam = s.activeCameraAtPlayhead;
    if (!cam || cam.locked) return;
    if (!this.specMoving) {
      this.specMoving = true;
      s.pushUndoSnapshot();
    }
    const pose = s.evalCameraAtCurrentFrame(cam.id);
    const step = (k.has('shift') ? s.spectatorShiftSpeed : s.spectatorSpeed) * dt;
    const e = pose.rawEye;
    const t = pose.rawTarget;
    let fx = t[0] - e[0];
    let fz = t[2] - e[2];
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    // kanan layar = (−Fz, Fx)
    const d: V3 = [(fx * fwd - fz * right) * step, up * step, (fz * fwd + fx * right) * step];
    const add = (v: V3): V3 => [+(v[0] + d[0]).toFixed(3), +(v[1] + d[1]).toFixed(3), +(v[2] + d[2]).toFixed(3)];
    if (pose.aimMode === 'followActor') {
      s.updateCameraTransform(cam.id, { followOffset: add(pose.followOffset as V3) });
    } else if (pose.aimMode === 'point') {
      s.updateCameraTransform(cam.id, { eye: add(e as V3), target: add(t as V3) });
    } else {
      s.updateCameraTransform(cam.id, { eye: add(e as V3) });
    }
    this.camManager.invalidatePaths();
  }

  /** Kereta No. 27 di Animate: key (atau pratinjau) track kereta → override posisi semua kereta yang tampil. */
  private lapCheckedKeys: unknown = null;

  private updateTrainFilm() {
    const s = this.session;
    s.trainAvailable = !!this.engine.world.train;
    if (s.studioMode !== 'animate' || !s.trainAvailable) {
      trainFilm.keyed = null;
      return;
    }
    // rekam: kereta yang sedang dikemudikan (subjek kereta / aktor naik kabin) → SEMUA kereta yang tampil
    // (termasuk kereta khusus film set) mengikuti kereta fisika yang dikemudikan, bukan key / kurva film
    const rec = s.sceneRec;
    const wt = this.engine.world.train;
    if (rec && rec.phase !== 'prep' && wt && (rec.subject.kind === 'train' || this.engine.trainDriving)) {
      trainFilm.keyed = () => ({ s: wt.manual.s, speed: wt.manual.v });
      return;
    }
    let keys = s.animTrack(TRAIN_ID)?.ch[TRAIN_CH];
    // data lama / hasil hapus key: loncatan putaran rute di antara key diperbaiki sekali tiap array key berganti
    if (keys && keys !== this.lapCheckedKeys) {
      if (s.repairTrainLaps()) keys = s.animTrack(TRAIN_ID)?.ch[TRAIN_CH];
      this.lapCheckedKeys = keys ?? null;
    }
    const ap = s.animPreview;
    const prev =
      ap && ap.actorId === TRAIN_ID && ap.projectId === s.file.activeProjectId && Math.round(s.exactFrame) === ap.frame
        ? ap.values[TRAIN_CH]
        : undefined;
    if (!keys?.length && prev === undefined) {
      trainFilm.keyed = null;
      if (trainFilm.shown) s.trainBaseS = trainFilm.shown.s;
      return;
    }
    const hold = s.animTrack(TRAIN_ID)?.keyHold;
    trainFilm.keyed = () => {
      const f = s.exactFrame;
      if (prev !== undefined) return { s: prev, speed: 0 };
      // di luar rentang key yang tidak ditahan → null: kereta ikut gerak aslinya (jadwal / kurva film set)
      const at = trainKeyedS(keys, hold, f);
      if (at === null) return null;
      const a = trainKeyedS(keys, hold, f - 0.5);
      const b = trainKeyedS(keys, hold, f + 0.5);
      // tepat di batas rentang key (sisi lain = gerak asli) → beda satu sisi
      const speed = a !== null && b !== null ? (b - a) * FPS : a !== null ? (at - a) * 2 * FPS : b !== null ? (b - at) * 2 * FPS : 0;
      return { s: at, speed };
    };
    // slider "Jarak di rel" di luar rentang key yang ditahan = posisi kereta yang sedang tampil
    if (prev === undefined && trainKeyedS(keys, hold, s.exactFrame) === null && trainFilm.shown) s.trainBaseS = trainFilm.shown.s;
  }

  /** Grup render kereta yang terlihat (kereta jadwal atau kereta film set). */
  private visibleTrainGroups(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    this.engine.scene.traverseVisible((o) => {
      if (o.name.startsWith('Copper Valley No. 27 · ') && o.parent && !o.parent.name.startsWith('Copper Valley No. 27')) out.push(o);
    });
    return out;
  }

  beforeFrame(now: number) {
    this.updateTrainFilm();
    // Sinkronkan kecepatan Free Spectator (tanpa kamera) dengan pengaturan kecepatan Spectator di session
    if (this.session.studioMode === 'animate' || !this.engine.cam.follow) {
      this.engine.cam.flySpeed = this.session.spectatorSpeed;
      this.engine.cam.flyShiftSpeed = this.session.spectatorShiftSpeed;
    }
    this.spectatorStep(now);
    const job = this.renderJob;
    if (job && job.active) {
      job.applyPlayhead();
      const inner = job.innerSize();
      const ro = this.engine.renderOverride;
      if (!ro || ro.w !== inner.w || ro.h !== inner.h) this.engine.setRenderOverride(inner);
    }
    let mapReloaded = false;
    const curMapHash = mapGeomHash(this.session.file.map);
    if (this.engine.world.townCast) this.engine.world.townCast.visible = this.session.file.map.townExtras !== false;
    if (curMapHash !== this.prevMapHash) {
      this.clearStageActors();
      this.sharedStageNav = null;
      this.engine.loadMapSpec(this.session.file.map);
      this.prevMapHash = curMapHash;
      this.camManager.invalidatePaths();
      mapReloaded = true;
    }
    const opening = this.session.studioMode === 'animate' && this.session.project.id === OPENING;
    const theme = opening ? 'dark' : this.session.file.map.theme;
    if (this.engine.settings.theme !== theme) this.engine.set({ theme });
    if (!opening) this.engine.world.updateOpening?.(0);
    if (this.filmSet && (this.session.studioMode !== 'animate' || this.session.project.id !== this.filmSet.id
      || this.filmSet.root !== this.engine.world.group)) {
      this.filmSet.set.hide();
      this.filmSet = undefined;
    }

    if (this.session.project.id !== this.prevProjectId) {
      this.prevProjectId = this.session.project.id;
      this.clearStageActors();
      this.restoreWorkCameraFromProject();
      this.camManager.invalidatePaths();
    }

    const targetAspect =
      this.session.studioMode === 'animate' && this.session.viewMode === 'viewfinder'
        ? this.session.project.cinematography.aspect
        : 'window';
    if (this.engine.settings.aspect !== targetAspect) {
      this.engine.set({ aspect: targetAspect, letterbox: true });
    }

    // Transisi bersih saat berpindah antara Object/Camera Mode <-> Playtest <-> Joint Lab <-> Horse Lab
    if (this.session.studioMode !== this.prevStudioMode) {
      const prev = this.prevStudioMode;
      this.prevStudioMode = this.session.studioMode;
      this.cinemaAudio.stopAllVoices();
      this.engine.director.cancel();
      this.engine.world.targetMarker.visible = false;
      if (prev === 'jointlab') {
        this.jointLabStage.setVisible(false);
      }
      if (prev === 'horselab') {
        this.horseLabStage.setVisible(false);
        this.engine.cam.freeOrbitPivot = null;
      }
      if (this.session.studioMode === 'playtest') {
        this.engine.cam.freeOrbitPivot = null;
        if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
          const sp = this.session.file.map.spawn;
          this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
          if (this.engine.settings.follow) {
            this.engine.applyCameraPreset(
              this.engine.settings.cameraPreset,
              (sp.headingDeg * Math.PI) / 180 + Math.PI
            );
          }
        }
        this.engine.schedulePersist();
        this.engine.requestMouseLook();
      } else if (this.session.studioMode === 'jointlab') {
        this.engine.exitMouseLook();
        this.jointLabStage.setVisible(this.session.showOverlays);
        this.jointLabStage.focusCameraOnCharacterNow();
      } else if (this.session.studioMode === 'horselab') {
        this.engine.exitMouseLook();
        this.horseLabStage.setVisible(true);
        this.horseLabStage.applyCameraPresetNow();
      } else {
        this.engine.exitMouseLook();
        this.restoreWorkCameraFromProject();
      }
    }

    if (this.session.studioMode === 'playtest') {
      this.jointLabStage.setVisible(false);
      this.horseLabStage.setVisible(false);
      this.engine.cam.freeOrbitPivot = null;
      this.engine.view.group.visible = true;
      this.engine.horseView.group.visible = true;
      for (const s of this.slots.values()) s.view.group.visible = false;
      for (const h of this.horseSlots.values()) h.model.group.visible = false;
      return;
    }

    this.engine.horseView.group.visible = false;

    if (this.session.studioMode === 'horselab') {
      this.jointLabStage.setVisible(false);
      this.engine.view.group.visible = false;
      for (const s of this.slots.values()) s.view.group.visible = false;
      for (const h of this.horseSlots.values()) h.model.group.visible = false;
      this.horseLabStage.setVisible(true);
      this.horseLabStage.update(now);
      return;
    }

    // Di mode Studio & Joint Lab, Spectator MURNI berporos di mata kamera user sendiri (`follow = false`, `freeOrbitPivot = null`)!
    this.engine.cam.freeOrbitPivot = null;
    if (this.engine.cam.follow && !this.recFollowCam) {
      this.engine.cam.setFollow(false);
      this.engine.settings.follow = false;
    }

    if (this.session.studioMode === 'jointlab') {
      this.horseLabStage.setVisible(false);
      for (const s of this.slots.values()) s.view.group.visible = false;
      for (const h of this.horseSlots.values()) h.model.group.visible = false;
      this.jointLabStage.update(now, this.session.showOverlays);
      return;
    }

    this.jointLabStage.setVisible(false);
    this.horseLabStage.setVisible(false);
    this.engine.view.group.visible = false;

    this.stepSceneRec(now);
    this.session.tick(now);
    this.syncStageActors(mapReloaded);

    const targetIntFrame = Math.floor(this.session.exactFrame);
    const actorVis = actorVisibility.get(this.session.project.id);
    const filmSecNow = this.session.exactFrame / FPS;
    for (const s of this.slots.values()) {
      s.view.group.visible = actorVis ? actorVis(s.id, filmSecNow) : true;
      s.view.setTheme(this.engine.settings.theme);
    }
    for (const h of this.horseSlots.values()) {
      h.model.group.visible = true;
      h.model.setTheme(this.engine.settings.theme);
      h.dust.setTheme(this.engine.settings.theme);
    }
    this.applySceneRecVisibility();
    // slow-mo/speed ramp mengubah hasil simulasi → cache lama tidak berlaku
    const wk = JSON.stringify(warpsOf(this.session.project));
    if (wk !== this.warpKey) {
      this.warpKey = wk;
      this.simCache.invalidate();
    }
    const cacheActors = [...this.slots.values()] as CacheActorSlot[];
    const cacheHorses = [...this.horseSlots.values()];
    // render film selalu memakai simulasi asli (audio & telemetri butuh state penuh)
    if (!(job && job.active) && this.simCache.has(targetIntFrame, cacheActors, cacheHorses)) {
      this.replayFrame = targetIntFrame;
    } else {
      this.replayFrame = -1;
      this.advanceAllSlotsToFrame(targetIntFrame);
    }
    this.backgroundFill(targetIntFrame, !!(job && job.active));
    this.updateBulletMesh(this.session.exactFrame);
    // animasi objek peta (alat berat dsb.) memakai waktu 3D efektif (otomatis dijeda selama klip `full2d` aktif!)
    const fps = this.session.project.fps || 24;
    const threeDSec = threeDFrameAt(this.session.project.cinematography.motionClips, this.session.exactFrame) / fps;
    runFilmAnimators(threeDSec, this.session.project.id);
    const resolvedOv = resolveTimelineOverlay(this.session.project, this.session.exactFrame);
    this.engine.filmOverlay =
      resolvedOv && (this.session.viewMode === 'viewfinder' || (job && job.active))
        ? { draw: resolvedOv.draw, t: resolvedOv.threeDSec }
        : null;

    let maxHorseSpd = 0;
    if (this.replayFrame >= 0) {
      maxHorseSpd = this.simCache.maxHorseSpeed(this.replayFrame, cacheActors.length);
    } else {
      for (const h of this.horseSlots.values()) {
        if (h.loco.speed > maxHorseSpd) maxHorseSpd = h.loco.speed;
      }
    }
    if (job && job.active) {
      const snap: AudioSnapshot = { horses: {}, actors: {} };
      const camPose = evaluateActiveShot(this.session.project.cinematography, this.session.exactFrame, this.locateActor);
      if (camPose) {
        const fx = camPose.target[0] - camPose.eye[0];
        const fz = camPose.target[2] - camPose.eye[2];
        const fl = Math.hypot(fx, fz) || 1;
        snap.cam = { x: camPose.eye[0], y: camPose.eye[1], z: camPose.eye[2], fx: fx / fl, fz: fz / fl };
      }
      for (const [id, h] of this.horseSlots) {
        snap.horses![id] = { x: h.loco.x, y: h.loco.groundY + 1.2, z: h.loco.z, v: h.loco.speed };
      }
      for (const [id, s] of this.slots) {
        snap.actors![id] = { x: s.loco.x, y: s.loco.groundS.value + 1.5, z: s.loco.z };
      }
      job.recordAudioFrame(maxHorseSpd, snap);
    }
    this.cinemaAudio.tickPlayback(
      this.session.playing && !this.session.project.previewRecordedMix,
      this.session.muted,
      this.session.globalFilmTimeSec,
      this.session.project.audioMood ?? 'frontier',
      maxHorseSpd
    );

    this.syncVoiceTrack();

    if (this.session.playing && targetIntFrame !== this.prevSoundFrame) {
      this.prevSoundFrame = targetIntFrame;
      for (const k of this.session.project.aiStage.keys) {
        if (k.kind === 'sound' && k.frame === targetIntFrame) this.playSoundEffect(k.sound, k.gain);
      }
    }
  }

  afterPose() {
    if (this.session.studioMode !== 'animate') {
      this.animEditor.gizmo.group.visible = false;
      if (this.takeRecorder.active && this.session.studioMode === 'playtest') {
        const e = this.engine;
        this.takeRecorder.sample(
          e.simTime,
          e.view.group.visible ? e.view.baseWP : null,
          e.horseView.group.visible ? (e.horseView.lastIK as unknown as HorseIKParams | null) : null,
          e.mountCtrl.isActive,
          e.world.train ? { s: e.world.train.service.s, manual: e.world.train.drive === 'manual' } : null
        );
      }
      return;
    }
    this.animEditor.armHorses(this.horseSlots.values(), true);
    this.drawBasePoses();
    // Animasi aktor buatan user di atas pose dasar (sim / cache / film set)
    this.animEditor.armHorses(this.horseSlots.values(), false);
    this.animEditor.applyHumans(this.slots.values());
    // Setelah interpolasi, cache, Move dan keyframe, gunakan tangan yang tampil.
    for (const h of this.horseSlots.values()) h.model.setReinHands(null);
    for (const actor of this.slots.values()) {
      if (!actor.view.group.visible) continue;
      const id = this.horseOfRider(actor.id);
      const horse = id ? this.horseSlots.get(id) : null;
      actor.view.contactShadow.visible = true;
      if (!horse?.model.group.visible) continue;
      const pose = this.animEditor.finalPose(actor.id) ?? actor.view.baseWP;
      actor.view.contactShadow.visible = horse.mountCtrl.isActive && !horse.mountCtrl.isMounted;
      if (!horse.mountCtrl.isActive || horse.riderId === actor.id) horse.model.setReinHands(pose.hand);
    }
    this.maybeScanAnim();
    const rendering = !!this.renderJob?.active;
    const showHelpers = !rendering && this.session.showOverlays && !this.session.playing;
    this.animEditor.updateOnion(this.slots, this.horseSlots, showHelpers && !this.recLive);
    this.animEditor.updateGizmo(this.slots, this.horseSlots, this.pickCamera ?? this.engine.cam.camera, showHelpers && !this.recLive);
    if (this.session.sceneRec?.phase === 'recording') this.sampleSceneRec();
  }

  /** Gambar pose dasar semua aktor (sim / cache / film set) untuk frame `session.exactFrame`. */
  private drawBasePoses() {
    this.applyActorPoses();
    const spec = filmSetSpec(this.session.project.id);
    if (spec && !this.engine.mapLoad.active) {
      const world = this.engine.world;
      this.filmSet ??= {
        id: this.session.project.id,
        root: world.group,
        set: spec.build({ root: world.group, scene: this.engine.scene, train: world.train }),
      };
      // A paused timeline may be simulating several seconds ahead. Give set IK and
      // face drawing the exact same sampled rig used by the viewport.
      const actors = this.replayFrame < 0 ? this.slots : new Map([...this.slots].map(([id, a], i) =>
        [id, { view: a.view, wardrobe: a.wardrobe, rig: this.simCache.displayRig(i) }]));
      this.filmSet.set.update(this.session.exactFrame / FPS, { actors, horses: this.horseSlots, locate: this.locateActor });
    }
    if (this.session.project.id === OPENING) this.engine.world.updateOpening?.(this.session.exactFrame / FPS, this.slots);
  }

  /** Status import pose film (UI progres). */
  captureProgress: { done: number; total: number } | null = null;

  /**
   * Ambil pose DASAR (sim / cache / film set — tanpa animasi user) aktor-aktor di frame [f0, f1], lalu kembalikan
   * playhead. Dipakai "Import pose film ke timeline" (mis. Last Bloom yang posenya di-bake di kode).
   */
  async captureFilmPoses(ids: string[], f0: number, f1: number): Promise<Map<string, { part: 'human' | 'horse'; data: number[]; rag?: number[] }>> {
    const s = this.session;
    if (s.playing) s.pause();
    const back = s.exactFrame;
    const out = new Map<string, { part: 'human' | 'horse'; data: number[]; rag?: number[] }>();
    for (const id of ids) out.set(id, this.slots.has(id) ? { part: 'human', data: [] } : { part: 'horse', data: [], rag: [] });
    const total = f1 - f0 + 1;
    this.captureProgress = { done: 0, total };
    for (let f = f0; f <= f1; f++) {
      s.exactFrame = f;
      const actors = [...this.slots.values()] as CacheActorSlot[];
      const horses = [...this.horseSlots.values()];
      if (this.simCache.has(f, actors, horses)) this.replayFrame = f;
      else {
        this.replayFrame = -1;
        this.advanceAllSlotsToFrame(f);
      }
      this.drawBasePoses();
      for (const [id, o] of out) {
        if (o.part === 'human') packHuman(this.slots.get(id)!.view.baseWP, o.data);
        else {
          const ik = this.horseSlots.get(id)?.model.lastBaseIK;
          if (ik) {
            packHorse(ik as unknown as HorseIKParams, o.data);
            packHorseRag(ik as unknown as HorseIKParams, o.rag);
          }
        }
      }
      if ((f - f0) % 24 === 23) {
        this.captureProgress = { done: f - f0 + 1, total };
        s.notify();
        await new Promise((r) => setTimeout(r, 0));
        s.exactFrame = f;
      }
    }
    this.captureProgress = null;
    s.seek(Math.round(back));
    return out;
  }

  /** Simpan pose aktor terpilih di playhead ke library (nilai kontrol + pose penuh yang tampil). */
  savePoseToLib(actorId: string, name: string) {
    const rig = this.session.animRigOf(actorId);
    if (!rig) return;
    const all = this.session.animValues(actorId);
    const values: Record<string, number> = {};
    for (const id in all) if (Math.abs(all[id]) > 1e-6) values[id] = +all[id].toFixed(5);
    const wp = rig === 'human' ? this.animEditor.finalPose(actorId) ?? this.slots.get(actorId)?.view.baseWP : null;
    this.session.addPoseToLib({ name, rig, values, full: wp ? packHuman(wp) : undefined });
  }

  /**
   * Terapkan pose penuh dari library sebagai POSE KEY di playhead, disejajarkan ke posisi & arah hadap aktor saat ini
   * (tinggi relatif lantai dipertahankan). `mirror` = cermin kiri↔kanan.
   */
  applyLibPoseFull(actorId: string, poseId: string, mirror: boolean) {
    const e = this.session.poseLib.find((p) => p.id === poseId);
    const cur = this.animEditor.finalPose(actorId) ?? this.slots.get(actorId)?.view.baseWP;
    if (!e?.full || !cur) return false;
    const packed = mirror ? mirrorPackedHuman(e.full) : e.full.slice();
    const t = unpackHuman(packed, 0, createWorldPose());
    const ya = new THREE.Euler().setFromQuaternion(bodyYawQuat(cur.torsoQ, new THREE.Quaternion()), 'YXZ').y;
    const yt = new THREE.Euler().setFromQuaternion(bodyYawQuat(t.torsoQ, new THREE.Quaternion()), 'YXZ').y;
    xfHuman(packed, 0, { yaw: ya - yt, ox: t.pelvis.x, oz: t.pelvis.z, dx: cur.pelvis.x - t.pelvis.x, dy: cur.groundY - t.groundY, dz: cur.pelvis.z - t.pelvis.z });
    this.session.insertPoseKey(actorId, packed);
    return true;
  }

  /** Import pose film aktor (+ kuda) di [f0, f1] → take terpasang (posisi asli) → opsional langsung bake. */
  async importFilmPoses(actorId: string, horseId: string | null, f0: number, f1: number, bake: boolean) {
    const ids = [actorId, ...(horseId ? [horseId] : [])];
    const cap = await this.captureFilmPoses(ids, f0, f1);
    const n = f1 - f0 + 1;
    const name = `Film f${f0}–${f1}`;
    const link = horseId ? rigmoId('link') : undefined;
    const entries: Array<{ actorId: string; take: PlacedTake }> = [];
    const clip: TakeClip = { id: rigmoId('take'), name, createdAt: new Date().toISOString(), n, mounted: !!horseId };
    for (const [id, c] of cap) {
      if (c.part === 'human') clip.human = c.data;
      else if (c.data.length === n * HORSE_FLOATS) {
        clip.horse = c.data;
        // kuda film yang sempat ragdoll: pose ragdoll (lutut) ikut tersimpan
        const rag = c.rag;
        if (rag?.length === n * HORSE_RAG_FLOATS && rag.some((v, i) => i % HORSE_RAG_FLOATS === 0 && v > 0)) clip.horseRag = rag;
      } else continue;
      entries.push({ actorId: id, take: { id: rigmoId('pt'), clip: clip.id, name, part: c.part, f0, inF: 0, outF: n - 1, xf: { ...IDENTITY_XF }, link } });
    }
    if (!entries.length) return 0;
    this.session.placeTakes(entries, clip);
    return bake ? this.session.bakeTake(entries[0].actorId, entries[0].take.id) : 0;
  }

  private scanRev = -1;
  private seenRev = -1;
  private seenRevAt = 0;
  private issuesSeen = -1;
  /** Scan anomali rentang take/pose key ±350 ms setelah edit terakhir (tidak saat play / render). */
  private maybeScanAnim() {
    const s = this.session;
    const now = performance.now();
    if (s.editRev !== this.seenRev) {
      this.seenRev = s.editRev;
      this.seenRevAt = now;
    }
    if (s.editRev !== this.scanRev && !s.playing && !this.renderJob?.active && !this.animEditor.dragging && now - this.seenRevAt > 350) {
      this.scanRev = s.editRev;
      for (const id of Object.keys(s.project.actorAnim?.tracks ?? {})) {
        if (this.slots.has(id)) this.animEditor.scanActor(id, this.horseSlots);
      }
    }
    // setAnimValues / seek memberi tahu UI sebelum pose baru dihitung. Segarkan angka sesudah FK.
    const poseKey = s.animSel ? `${s.animSel.actorId}|${s.frame}|${s.editRev}|${this.animEditor.issuesVersion}` : '';
    if (!s.playing && (s.animPoseKey !== poseKey || this.animEditor.issuesVersion !== this.issuesSeen)) {
      s.animPoseKey = poseKey;
      this.issuesSeen = this.animEditor.issuesVersion;
      // tanda anomali di timeline/inspector diperbarui (tanpa menandai file berubah)
      queueMicrotask(() => s.notify());
    }
  }

  /**
   * Kunci tangan/kaki di playhead: `world` = titik dunia sekarang, `horse` = titik relatif badan kuda (yang
   * ditunggangi, atau kuda terdekat). Kontak berlaku sampai dilepas (atau akhir film).
   */
  addAnimContactAtPlayhead(actorId: string, control: 'hand_L' | 'hand_R' | 'foot_L' | 'foot_R', space: 'world' | 'horse') {
    const wp = this.animEditor.finalPose(actorId) ?? this.slots.get(actorId)?.view.baseWP;
    if (!wp) return false;
    const i = control.endsWith('_L') ? 0 : 1;
    const pt = (control.startsWith('hand') ? wp.hand[i] : wp.ankle[i]).clone();
    let horseId: string | undefined;
    if (space === 'horse') {
      horseId = this.animEditor.ridingOf.get(actorId) ?? undefined;
      if (!horseId) {
        let best = Infinity;
        for (const [hid, h] of this.horseSlots) {
          const ik = h.model.lastIK;
          if (!ik) continue;
          const d = Math.hypot(ik.x - pt.x, ik.z - pt.z);
          if (d < best) {
            best = d;
            horseId = hid;
          }
        }
      }
      const st = horseId ? this.animEditor.horseFinalState(horseId) : null;
      if (!st) return false;
      pt.applyMatrix4(horseBodyMatrix(st).invert());
    }
    const f = this.session.frame;
    this.session.addAnimContact(actorId, {
      control,
      f0: f,
      f1: this.session.project.duration,
      space,
      horseId,
      p: [+pt.x.toFixed(4), +pt.y.toFixed(4), +pt.z.toFixed(4)],
      blend: 4,
    });
    return true;
  }

  /** Raycast badan aktor/kuda (untuk memilih aktor yang dianimasikan). */
  private pickAnimActor = (ray: THREE.Raycaster): string | null => {
    let best: { id: string; d: number } | null = null;
    for (const s of this.slots.values()) {
      if (!s.view.group.visible) continue;
      const h = ray.intersectObjects(s.view.pickables, false)[0];
      if (h && (!best || h.distance < best.d)) best = { id: s.id, d: h.distance };
    }
    for (const hs of this.horseSlots.values()) {
      if (!hs.model.group.visible) continue;
      const h = ray.intersectObject(hs.model.group, true)[0];
      if (h && (!best || h.distance < best.d)) best = { id: hs.id, d: h.distance };
    }
    if (this.session.trainAvailable) {
      const h = ray.intersectObjects(this.visibleTrainGroups(), true)[0];
      if (h && (!best || h.distance < best.d)) best = { id: TRAIN_ID, d: h.distance };
    }
    return best?.id ?? null;
  };

  private applyActorPoses() {
    if (this.replayFrame >= 0 && this.simCache.apply(this.replayFrame, [...this.slots.values()], [...this.horseSlots.values()])) return;
    this.simCache.noteLiveFrame(Math.floor(this.session.exactFrame));
    for (const s of this.slots.values()) {
      const boundH = this.findBoundHorseForActor(s.id);
      if (boundH && boundH.mountCtrl.isActive) {
        s.view.applyWorldPose(boundH.mountCtrl.curRiderPose, s.rig, 'idle');
      } else if (s.actions.state !== 'grounded') {
        s.view.applyWorldPose(s.actions.curWorldPose, s.rig, 'idle');
      } else {
        s.view.apply(s.loco, s.rig, 'idle');
      }
      s.wardrobe?.update(s.rig);
    }
    for (const h of this.horseSlots.values()) {
      h.loco.applyToModel(h.model, 1);
    }
  }

  beforeCamera() {
    // selama rekam di scene kamera mengikuti subjek: jangan timpa kamera kerja user (dipulihkan sesudah rekam)
    if (this.session.studioMode === 'animate' && this.session.viewMode === 'free' && !this.session.sceneRec) {
      this.saveWorkCameraToProject();
    }
  }

  resolveRenderCamera(_dt: number, viewportAspect: number) {
    if (this.session.studioMode === 'playtest') {
      this.camManager.helperGroup.visible = false;
      return null;
    }

    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab') {
      this.camManager.helperGroup.visible = false;
      return {
        mainCamera: this.engine.cam.camera,
        pipCamera: null,
        dofFocus: 10,
        dofAperture: 0,
        motionBlur: 0,
        exposure: 0.1,
      };
    }

    // rekam di scene dengan kamera ikut subjek → kamera orang ketiga engine
    if (this.recLive && this.session.sceneRecOpts.camera === 'follow') {
      this.camManager.helperGroup.visible = false;
      return null;
    }

    const cin = this.session.project.cinematography;
    const activeShot = evaluateActiveShot(cin, this.session.exactFrame, this.locateActor);
    this.lastEvaluatedShot = activeShot;

    const showHelpersInFree = this.session.viewMode === 'free' && this.session.showOverlays;
    const activeThreeCam = (this.pickCamera = this.camManager.sync({
      cameras: cin.cameras,
      activePose: activeShot,
      selectedCameraId: this.session.selectedCameraId,
      exactFrame: this.session.exactFrame,
      duration: this.session.project.duration,
      aspectKey: cin.aspect,
      viewportAspect,
      gizmoMode: this.session.gizmoMode,
      showOverlays: showHelpersInFree,
      darkTheme: this.engine.settings.theme === 'dark',
      locateActor: this.locateActor,
    }));
    // The mine is hundreds of metres below the surface. Cull the exterior
    // for these shots only. The manager resets the projection on every shot.
    if (this.session.project.id === OPENING && activeThreeCam instanceof THREE.PerspectiveCamera && activeThreeCam.position.y < -300) {
      activeThreeCam.far = 135;
      activeThreeCam.updateProjectionMatrix();
    }
    // Bayangan matahari dipusatkan di subjek yang difokus, juga saat lensa panjang memotret dari jauh.
    activeThreeCam.userData.shadowFocus = activeShot.resolvedFocusDist;
    if (this.session.viewMode !== 'viewfinder') this.pickCamera = this.engine.cam.camera;
    this.camManager.helperGroup.visible = showHelpersInFree;
    if (showHelpersInFree) {
      this.camManager.scaleGizmoForViewer(this.engine.cam.camera);
    }

    // render film = selalu tampilan final; selain itu mengikuti mode shading viewport
    const filmRendering = this.renderJob?.state === 'rendering';
    const shading = filmRendering ? 'rendered' : this.viewportShading;
    const fx = shading === 'rendered';
    // DOF & motion blur hanya milik kamera SHOT saat melihat lewat kamera itu. Di luar shot (tanpa kamera) dan di
    // pandangan bebas tidak ada aperture: dulu kamera cadangan (aperture 6, autofocus) membuat viewport buram.
    const lensFx = fx && !!activeShot.cutId;

    if (this.session.viewMode === 'viewfinder') {
      return {
        mainCamera: activeThreeCam,
        pipCamera: null,
        dofFocus: activeShot.resolvedFocusDist,
        dofAperture: lensFx ? activeShot.aperture : 0,
        dofFstop: lensFx ? activeShot.fstop : undefined,
        dofFocal: activeShot.focal,
        motionBlur: lensFx ? activeShot.motionBlur : 0,
        exposure: shading === 'wire' || shading === 'solid' ? 0.1 : activeShot.exposure,
        shading,
      };
    }

    return {
      mainCamera: this.engine.cam.camera,
      pipCamera: this.session.showPiP ? activeThreeCam : null,
      dofFocus: activeShot.resolvedFocusDist,
      dofAperture: 0,
      dofFstop: undefined,
      dofFocal: activeShot.focal,
      motionBlur: 0,
      exposure: fx ? activeShot.exposure : 0.1,
      shading,
      pipAspect: ASPECTS[this.session.project.cinematography.aspect] ?? viewportAspect,
      hideHelpersForShot: (hidden: boolean) => {
        this.camManager.helperGroup.visible = hidden ? false : showHelpersInFree;
      },
    };
  }

  /* ═══════════════════════ INTERAKSI 3D VIEWPORT ═══════════════════════ */

  /** Klik kiri saat rekam: posisi tekan (+ apakah mouse sedang terkunci) untuk klik lantai saat dilepas. */
  private recFloorDown: { x: number; y: number; locked: boolean } | null = null;

  private onPointerDown(e: PointerEvent, ndc: THREE.Vector2, domEl: HTMLElement): boolean {
    // Rekam di scene: klik kiri = jalan ke titik lantai (klik kanan/tengah tetap mengunci mouse untuk memutar kamera)
    if (this.recLive && e.button === 0 && !e.altKey && this.session.sceneRec?.phase === 'recording' && this.engine.settings.clickFloorMode !== 'off') {
      e.preventDefault();
      this.recFloorDown = { x: e.clientX, y: e.clientY, locked: document.pointerLockElement === domEl };
      return true;
    }
    if (this.session.studioMode === 'playtest' || this.recLive) return false;

    if (this.session.studioMode === 'horselab') {
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        if (this.horseLabStore.camPreset !== 'free') {
          this.horseLabStore.setCamPreset('free');
        }
        return false;
      }
      return true;
    }

    if (this.session.studioMode === 'jointlab') {
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        if (this.jointLabStore.cameraMode !== 'free') {
          this.jointLabStore.setCameraMode('free');
        }
        return false;
      }
      return true;
    }

    // Eyedropper aktif: klik kiri memilih objek/mesh sebagai target kamera
    const pm = this.session.pickMode;
    if (pm && e.button === 0) {
      e.preventDefault();
      const got = this.pickPartAt(ndc);
      if (got) {
        const bone = `part:${got.part}` as const;
        if (pm.purpose === 'track') this.session.setTrackTarget(pm.cameraId, got.id, bone);
        else if (pm.purpose === 'follow') this.session.setFollowTarget(pm.cameraId, got.id, bone);
        else this.session.setFocusObject(pm.cameraId, `${got.id}|${bone}`);
        this.camManager.invalidatePaths();
      }
      this.session.setPickMode(null);
      return true;
    }

    // Editor animasi: gizmo sendi / pilih aktor (free & viewfinder)
    if (e.button === 0 && !e.altKey && !this.session.playing && !this.session.sceneRec) {
      const cam = this.pickCamera ?? this.engine.cam.camera;
      let helperHit = false;
      if (this.session.viewMode === 'free') {
        this.raycaster.setFromCamera(ndc, this.engine.cam.camera);
        helperHit = !!this.camManager.raycastHelpers(this.raycaster);
      }
      const took = this.animEditor.pointerDown(e, ndc, cam, domEl, this.pickAnimActor, !helperHit);
      if (took) return true;
    }

    const isOrbitBtn = e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey);
    if (this.session.viewMode === 'viewfinder' && isOrbitBtn) {
      if (this.session.lockCameraToView) {
        e.preventDefault();
        this.session.pushUndoSnapshot();
        this.lockedViewDrag = 'orbit';
        domEl.setPointerCapture(e.pointerId);
        return true;
      } else {
        // Keluar dari kamera tepat di titik kamera aktif itu sendiri (`stepBack = false`), lalu langsung rotasi Spectator!
        this.session.setViewMode('free', false);
        return false;
      }
    }

    if (this.session.viewMode === 'free' && e.button === 0 && !e.altKey) {
      this.raycaster.setFromCamera(ndc, this.engine.cam.camera);
      const hit = this.camManager.raycastHelpers(this.raycaster);
      if (hit) {
        if (hit.kind === 'camera') {
          this.session.selectCamera(hit.cameraId);
          if (this.session.gizmoMode === 'select') this.session.setGizmoMode('moveEye');
          return true;
        }
        if (hit.kind === 'cameraTarget') {
          this.session.selectCamera(hit.cameraId);
          this.session.setGizmoMode('moveTarget');
          return true;
        }
        if (hit.kind === 'gizmo' && this.session.selectedCameraId) {
          const camId = this.session.selectedCameraId;
          const pose = this.session.evalCameraAtCurrentFrame(camId);
          const targetMode = this.session.gizmoMode === 'moveTarget' ? 'target' : 'eye';
          const startValue: V3 =
            targetMode === 'target'
              ? pose.aimMode === 'point'
                ? ([...pose.rawTarget] as V3)
                : ([...pose.targetOffset] as V3)
              : pose.aimMode === 'followActor'
                ? ([...pose.followOffset] as V3)
                : ([...pose.rawEye] as V3);
          const actorSample = pose.actorId ? this.locateActor(pose.actorId, this.session.exactFrame) : null;

          const axisDir =
            hit.axis === 'x'
              ? new THREE.Vector3(1, 0, 0)
              : hit.axis === 'y'
                ? new THREE.Vector3(0, 1, 0)
                : new THREE.Vector3(0, 0, 1);

          const camDir = new THREE.Vector3();
          this.engine.cam.camera.getWorldDirection(camDir);
          const freePlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), hit.origin);
          const startPlanePt = new THREE.Vector3();
          if (!this.raycaster.ray.intersectPlane(freePlane, startPlanePt)) startPlanePt.copy(hit.origin);

          const startScalar =
            hit.axis === 'free' ? 0 : projectRayOntoAxisLine(this.raycaster.ray, hit.origin, axisDir);

          this.session.pushUndoSnapshot();
          this.activeGizmoDrag = {
            axis: hit.axis,
            cameraId: camId,
            targetMode,
            axisOrigin: hit.origin.clone(),
            axisDir,
            startScalar,
            startPlanePt,
            freePlane,
            startValue,
            followLocal: pose.aimMode === 'followActor' && pose.followLocal,
            actorHeadingRad: actorSample?.headingRad ?? 0,
          };
          domEl.setPointerCapture(e.pointerId);
          return true;
        }
      }

      for (const slot of this.slots.values()) {
        if (!slot.view.group.visible) continue;
        if (this.raycaster.intersectObjects(slot.view.pickables, false).length > 0) {
          if (e.detail >= 2) this.focusWorkCameraOnActor(slot.id);
          return true;
        }
      }
      return true;
    }

    return false;
  }

  private onPointerMove(e: PointerEvent, ndc: THREE.Vector2, dx: number, dy: number, _frameH: number): boolean {
    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab' || this.recLive) {
      return false;
    }

    if (this.lockedViewDrag !== 'none') {
      const activeCam = this.session.activeCameraAtPlayhead;
      const pose = this.session.evalCameraAtCurrentFrame(activeCam.id);

      // Track Tracking baru: Track To aktif → drag mengatur offset bidik di key Tracking playhead (key kamera tak disentuh)
      if (this.session.usesTrackKeys(activeCam.id)) {
        const ts = this.session.evalTrackState(activeCam.id);
        if (ts.aim >= 0.5) {
          this.session.setTrackAt(
            activeCam.id,
            {
              aimYawOffset: Math.max(-75, Math.min(75, +(ts.aimYawOffset - dx * 0.25).toFixed(2))),
              aimPitchOffset: Math.max(-45, Math.min(45, +(ts.aimPitchOffset - dy * 0.22).toFixed(2))),
            },
            false
          );
          this.camManager.invalidatePaths();
          return true;
        }
      }

      // Pada mode Follow Object / Track To, drag langsung mengatur Rotation Offset (Yaw/Pitch) tanpa memutus tracking!
      if (pose.aimMode === 'followActor' || pose.aimMode === 'lookActor') {
        const nextYaw = Math.max(-75, Math.min(75, +(pose.aimYawOffset - dx * 0.25).toFixed(2)));
        const nextPitch = Math.max(-45, Math.min(45, +(pose.aimPitchOffset - dy * 0.22).toFixed(2)));
        this.session.updateCameraTransform(activeCam.id, {
          aimYawOffset: nextYaw,
          aimPitchOffset: nextPitch,
        });
        this.camManager.invalidatePaths();
        return true;
      }

      // track Tracking baru: putar arah BEBAS dari key kamera (bukan pose hasil tracking/peredaman)
      const freePose = this.session.usesTrackKeys(activeCam.id) ? this.session.evalFreeTransform(activeCam.id) : null;
      const eye = new THREE.Vector3(...(freePose?.eye ?? pose.rawEye));
      const tgt = new THREE.Vector3(...(freePose?.target ?? pose.rawTarget));

      // Putar arah pandang langsung dari titik mata kamera (First-Person Camera Look — tanpa panning!)
      const fwd = tgt.clone().sub(eye);
      const sph = new THREE.Spherical().setFromVector3(fwd);
      sph.theta -= dx * 0.0048;
      sph.phi = Math.max(0.08, Math.min(Math.PI - 0.08, sph.phi + dy * 0.0048));
      fwd.setFromSpherical(sph);
      const nextTgt: V3 = [
        +(eye.x + fwd.x).toFixed(2),
        +(eye.y + fwd.y).toFixed(2),
        +(eye.z + fwd.z).toFixed(2),
      ];
      this.session.updateCameraTransform(activeCam.id, {
        aimMode: 'point',
        eye: [eye.x, eye.y, eye.z],
        target: nextTgt,
      });
      this.camManager.invalidatePaths();
      return true;
    }

    if (this.animEditor.pointerMove(ndc, this.pickCamera ?? this.engine.cam.camera, dx, dy, e.pointerId)) return true;

    if (this.activeGizmoDrag) {
      const gd = this.activeGizmoDrag;
      this.raycaster.setFromCamera(ndc, this.engine.cam.camera);
      const delta = new THREE.Vector3();

      if (gd.axis === 'free') {
        const curPt = new THREE.Vector3();
        if (!this.raycaster.ray.intersectPlane(gd.freePlane, curPt)) return true;
        delta.subVectors(curPt, gd.startPlanePt);
      } else {
        const curScalar = projectRayOntoAxisLine(this.raycaster.ray, gd.axisOrigin, gd.axisDir);
        delta.copy(gd.axisDir).multiplyScalar(curScalar - gd.startScalar);
      }

      let dxLocal = delta.x;
      let dzLocal = delta.z;
      if (gd.targetMode === 'eye' && gd.followLocal) {
        const c = Math.cos(gd.actorHeadingRad);
        const s = Math.sin(gd.actorHeadingRad);
        dxLocal = delta.x * c - delta.z * s;
        dzLocal = delta.x * s + delta.z * c;
      }

      const nextVal: V3 = [
        +(gd.startValue[0] + dxLocal).toFixed(2),
        +(gd.startValue[1] + delta.y).toFixed(2),
        +(gd.startValue[2] + dzLocal).toFixed(2),
      ];
      const cam = this.session.cameras.find((c) => c.id === gd.cameraId);
      if (cam) {
        const curPose = this.session.evalCameraAtCurrentFrame(cam.id);
        if (gd.targetMode === 'target') {
          this.session.updateCameraTransform(cam.id, { target: nextVal });
        } else if (curPose.aimMode === 'followActor') {
          this.session.updateCameraTransform(cam.id, { followOffset: nextVal });
        } else {
          this.session.updateCameraTransform(cam.id, { eye: nextVal });
        }
        this.camManager.invalidatePaths();
      }
      return true;
    }

    return false;
  }

  private onPointerUp(e: PointerEvent): boolean {
    const fd = this.recFloorDown;
    if (fd && e.button === 0) {
      this.recFloorDown = null;
      if (this.recLive && (fd.locked || Math.hypot(e.clientX - fd.x, e.clientY - fd.y) < 6)) this.recClickFloor(e, fd.locked);
      return true;
    }
    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab' || this.recLive) {
      return false;
    }
    if (this.lockedViewDrag !== 'none') {
      this.lockedViewDrag = 'none';
      return true;
    }
    if (this.animEditor.pointerUp(e)) return true;
    if (this.activeGizmoDrag) {
      this.activeGizmoDrag = null;
      return true;
    }
    return false;
  }

  /**
   * Klik lantai selama rekam: sinar dari kamera yang sedang tampil (kamera orang ketiga atau kamera shot) lewat
   * titik kursor — atau tengah layar (titik bidik) bila mouse terkunci — ke lantai yang bisa dipijak.
   */
  /**
   * Tambah pemeran (manusia / kuda) dari aset di titik tengah pandangan yang mengenai lantai, menghadap kamera.
   * Bila sudah ada pemeran di dekat titik itu, digeser ke samping (kanan layar) agar tidak bertumpuk.
   */
  spawnCast(kind: 'human' | 'horse', assetId: string): string | null {
    const s = this.session;
    const eng = this.engine;
    const cam = s.viewMode === 'viewfinder' ? this.pickCamera ?? eng.cam.camera : eng.cam.camera;
    cam.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
    const hits = this.raycaster.intersectObjects(eng.world.walkables, true).filter((h) => h.distance < 120);
    let p: THREE.Vector3;
    if (hits.length) p = hits[0].point.clone();
    else {
      // tanpa lantai di tengah layar: 8 m di depan kamera
      const dir = new THREE.Vector3();
      cam.getWorldDirection(dir);
      dir.y = 0;
      dir.normalize();
      p = cam.position.clone().addScaledVector(dir, 8);
      p.y = eng.terrain.heightAt(p.x, p.z, 0);
    }
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    const st = s.project.aiStage;
    const occupied = [...st.actors.map((a) => [a.x, a.z]), ...(st.horses ?? []).map((h) => [h.x, h.z])];
    const gap = kind === 'horse' ? 2.4 : 1.1;
    for (let k = 0; k < 24 && occupied.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < gap); k++) p.addScaledVector(right, gap);
    const ground = eng.terrain.heightAt(p.x, p.z, 0);
    const heading = (Math.atan2(cam.position.x - p.x, cam.position.z - p.z) * 180) / Math.PI;
    const at = { x: p.x, z: p.z, heading, ...(kind === 'human' && p.y > ground + 0.25 ? { y: p.y } : {}) };
    return kind === 'human' ? s.spawnHuman(assetId, at) : s.spawnHorse(assetId, at);
  }

  private recClickFloor(e: PointerEvent, center: boolean) {
    const eng = this.engine;
    const cam = this.session.viewMode === 'viewfinder' ? this.pickCamera ?? eng.cam.camera : eng.cam.camera;
    const el = eng.renderer.domElement;
    const r = el.getBoundingClientRect();
    const ndc = center ? new THREE.Vector2(0, 0) : new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, cam);
    const hits = this.raycaster.intersectObjects(eng.world.walkables, true);
    if (!hits.length) return;
    const p = hits[0].point;
    eng.clickMoveTo(Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, p.y);
  }

  private onWheel(delta: number): boolean {
    if (this.session.studioMode === 'playtest' || this.session.studioMode === 'horselab' || this.recLive) return false;
    if (this.session.studioMode === 'jointlab') {
      return this.jointLabStage.onWheel(delta);
    }

    // Di dalam Camera Viewfinder (0) saat Lock Camera to View = ON: scroll maju-mundur (dolly) kamera sepanjang arah bidiknya
    if (this.session.viewMode === 'viewfinder' && this.session.lockCameraToView) {
      const activeCam = this.session.activeCameraAtPlayhead;
      const pose = this.session.evalCameraAtCurrentFrame(activeCam.id);
      if (pose.aimMode === 'followActor') {
        const factor = Math.max(0.75, Math.min(1.25, 1 + delta * 0.001));
        const [ox, oy, oz] = pose.followOffset;
        const len = Math.max(0.01, Math.hypot(ox, oy, oz));
        const nextLen = Math.max(1.2, Math.min(40, len * factor));
        const sc = nextLen / len;
        this.session.updateCameraTransform(activeCam.id, {
          followOffset: [+(ox * sc).toFixed(2), +(oy * sc).toFixed(2), +(oz * sc).toFixed(2)],
        });
        this.camManager.invalidatePaths();
        return true;
      }
      const eye = new THREE.Vector3(...pose.rawEye);
      const tgt = new THREE.Vector3(...pose.rawTarget);
      const fwd = tgt.clone().sub(eye).normalize();
      const step = -delta * 0.0045;
      eye.addScaledVector(fwd, step);
      tgt.addScaledVector(fwd, step);
      this.session.updateCameraTransform(activeCam.id, {
        aimMode: 'point',
        eye: [+eye.x.toFixed(2), +eye.y.toFixed(2), +eye.z.toFixed(2)],
        target: [+tgt.x.toFixed(2), +tgt.y.toFixed(2), +tgt.z.toFixed(2)],
      });
      this.camManager.invalidatePaths();
      return true;
    }

    // Di mode Spectator (`Free View`), origin berada di kamera user sendiri (`flyPos`), BUKAN entitas target —
    // sehingga scroll TIDAK melakukan zoom ke origin mana pun!
    return true;
  }

  dispose() {
    this.animEditor.dispose();
    this.clearStageActors();
    this.jointLabStage.dispose();
    this.horseLabStage.dispose();
    this.camManager.dispose(this.engine.scene);
    if (this.engine.timeline) this.engine.timeline = null;
  }
}
