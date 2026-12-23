/**
 * horseLabStage3D.ts — Panggung Inspeksi Interaktif 3D untuk Model Kuda (`HorseModel`):
 *   • Kamera Putar / Turnaround Presets (`3/4 Hero`, `Front`, `Left Side`, `Right Side`, `Rear`, `Head Detail`, `Saddle Detail`)
 *   • Toggle Gaya Tungkai (`Stickman + Hooves` [Default], `Hybrid`, `Full Coat`)
 *   • Toggle Perlengkapan Koboi (`Saddle`, `Blanket`, `Bridle + Reins`, `Breastcollar`, `Saddlebag`, `Lantern`, `Bedroll`)
 *   • Pose Referensi (`Stand Turnaround`, `Grazing`, `Gallop Pose`, `Trot Pose`, `Alert`) & Slider Sendi Manual
 *   • Pembanding Skala Manusia Koboi (`Sheriff Walt` berdiri di sebelah kuda) & Titik Sendi Anatomi
 */
import * as THREE from 'three';
import type { Engine } from '../../sim/engine';
import {
  DEFAULT_HORSE_HAIR,
  DEFAULT_HORSE_TACK,
  HorseModel,
  makeHorsePresetPose,
  type HorseCoatId,
  type HorseHairConfig,
  type HorsePoseParams,
  type HorsePresetPoseId,
  type HorseTackConfig,
} from '../../sim/horseModel';
import { Locomotion } from '../../sim/locomotion';
import { Rig } from '../../sim/rig';
import { StickmanView } from '../../sim/view';
import { CAST } from '../cast';
import { freeTree } from '../../sim/gpu';
import { Wardrobe } from '../models';

export type HorseCamPresetId =
  | 'hero34'
  | 'front'
  | 'sideLeft'
  | 'sideRight'
  | 'rear'
  | 'headClose'
  | 'tackClose'
  | 'free';

export class HorseLabStore {
  coatId: HorseCoatId = 'chestnut';
  presetPose: HorsePresetPoseId = 'stand';
  pose: HorsePoseParams = makeHorsePresetPose('stand');
  tack: HorseTackConfig = { ...DEFAULT_HORSE_TACK };
  hair: HorseHairConfig = { ...DEFAULT_HORSE_HAIR };

  camPreset: HorseCamPresetId = 'hero34';
  turntable = false;
  subtleBreath = true;
  showJointDots = false;
  showCowboyScale = false;

  private listeners = new Set<() => void>();
  private rev = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshotKey(): string {
    return `${this.rev}|${this.coatId}|${this.presetPose}|${this.camPreset}|${this.turntable}|${this.subtleBreath}|${this.showJointDots}|${this.showCowboyScale}|${this.hair.maneStyle}|${this.hair.tailStyle}|${this.hair.hairColor}|${this.tack.saddleStyle}|${this.tack.hornStyle}|${this.tack.stirrupStyle}|${this.tack.blanketStyle}|${this.tack.bridleStyle}|${this.tack.saddlebagStyle}|${this.tack.bedrollStyle}`;
  }

  private bump() {
    this.rev++;
    this.listeners.forEach((fn) => fn());
  }

  setCoat(c: HorseCoatId) {
    this.coatId = c;
    this.bump();
  }

  applyPresetPose(p: HorsePresetPoseId) {
    this.presetPose = p;
    this.pose = makeHorsePresetPose(p);
    this.bump();
  }

  patchPose(patch: Partial<HorsePoseParams>) {
    this.pose = { ...this.pose, ...patch };
    this.bump();
  }

  patchTack(patch: Partial<HorseTackConfig>) {
    this.tack = { ...this.tack, ...patch };
    this.bump();
  }

  patchHair(patch: Partial<HorseHairConfig>) {
    this.hair = { ...this.hair, ...patch };
    this.bump();
  }

  applyTackBundle(bundle: 'frontier' | 'vaquero' | 'cavalry' | 'outlaw' | 'bareback') {
    if (bundle === 'frontier') {
      this.tack = { ...DEFAULT_HORSE_TACK };
    } else if (bundle === 'vaquero') {
      this.tack = {
        saddleStyle: 'vaquero',
        hornStyle: 'silver',
        stirrupStyle: 'hooded',
        blanketStyle: 'turquoise_stripe',
        saddlebagStyle: 'collector',
        bedrollStyle: 'plaid_red',
        bridleStyle: 'silver',
        breastcollar: true,
        lantern: false,
      };
    } else if (bundle === 'cavalry') {
      this.tack = {
        saddleStyle: 'cavalry',
        hornStyle: 'brass',
        stirrupStyle: 'brass',
        blanketStyle: 'cavalry_blue',
        saddlebagStyle: 'canvas',
        bedrollStyle: 'canvas',
        bridleStyle: 'cavalry',
        breastcollar: true,
        lantern: false,
      };
    } else if (bundle === 'outlaw') {
      this.tack = {
        saddleStyle: 'outlaw',
        hornStyle: 'roping',
        stirrupStyle: 'iron',
        blanketStyle: 'ochre_sun',
        saddlebagStyle: 'studded',
        bedrollStyle: 'oilskin',
        bridleStyle: 'classic',
        breastcollar: true,
        lantern: true,
      };
    } else {
      this.tack = {
        saddleStyle: 'none',
        hornStyle: 'none',
        stirrupStyle: 'none',
        blanketStyle: 'none',
        saddlebagStyle: 'none',
        bedrollStyle: 'none',
        bridleStyle: 'none',
        breastcollar: false,
        lantern: false,
      };
    }
    this.bump();
  }

  setCamPreset(c: HorseCamPresetId) {
    this.camPreset = c;
    this.bump();
  }

  setTurntable(v: boolean) {
    this.turntable = v;
    this.bump();
  }

  setSubtleBreath(v: boolean) {
    this.subtleBreath = v;
    this.bump();
  }

  setShowJointDots(v: boolean) {
    this.showJointDots = v;
    this.bump();
  }

  setShowCowboyScale(v: boolean) {
    this.showCowboyScale = v;
    this.bump();
  }
}

export class HorseLabStage3D {
  readonly rootGroup = new THREE.Group();
  readonly horse = new HorseModel();
  private dotsGroup = new THREE.Group();
  private jointDots: THREE.Mesh[] = [];

  private cowboyView: StickmanView | null = null;
  private cowboyWardrobe: Wardrobe | null = null;
  private cowboyLoco: Locomotion | null = null;
  private cowboyRig: Rig | null = null;

  private anchorX = -10.5;
  private anchorZ = 1.4;
  private anchorY = 0;
  private turntableAngle = 0;
  private lastNow = 0;

  constructor(
    readonly engine: Engine,
    readonly store: HorseLabStore
  ) {
    this.rootGroup.name = 'HorseLabStage3D';
    this.rootGroup.visible = false;

    this.rootGroup.add(this.horse.group, this.dotsGroup);
    engine.scene.add(this.rootGroup);

    // 19 Titik Sendi Kuda untuk verifikasi kerangka rig
    const sphGeo = new THREE.SphereGeometry(0.024, 14, 10);
    const colors = [
      0x10b981, 0x34d399, 0x6ee7b7, 0x059669, // FL
      0xf43f5e, 0xfb7185, 0xfda4af, 0xe11d48, // FR
      0x3b82f6, 0x60a5fa, 0x93c5fd, 0x2563eb, // HL
      0xa855f7, 0xc084fc, 0xd8b4fe, 0x9333ea, // HR
      0xf59e0b, 0x38bdf8, 0xfacc15,           // Body, NeckBase, HeadPivot
    ];
    for (const hex of colors) {
      const m = new THREE.Mesh(
        sphGeo,
        new THREE.MeshBasicMaterial({
          color: hex,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          opacity: 0.95,
        })
      );
      m.renderOrder = 1005;
      this.dotsGroup.add(m);
      this.jointDots.push(m);
    }

    // Karakter pembanding skala (Sheriff Walt)
    const waltLook = CAST.find((c) => c.id === 'walt');
    if (waltLook) {
      this.cowboyView = new StickmanView();
      this.cowboyWardrobe = new Wardrobe(waltLook, this.cowboyView);
      this.cowboyLoco = new Locomotion(engine.terrain);
      this.cowboyRig = new Rig(this.cowboyLoco);
      this.cowboyView.group.visible = false;
      this.rootGroup.add(this.cowboyView.group);
    }
  }

  setVisible(vis: boolean) {
    this.rootGroup.visible = vis;
  }

  syncPlacementWithMap() {
    const isTown = this.engine.settings.map === 'town';
    if (isTown) {
      this.anchorX = -10.5;
      this.anchorZ = 1.4;
      this.anchorY = this.engine.terrain.heightAt(this.anchorX, this.anchorZ);
    } else {
      const sp = this.engine.activeMapSpec?.spawn;
      this.anchorX = sp ? sp.x : 0;
      this.anchorZ = sp ? sp.z : 0;
      this.anchorY = this.engine.terrain.heightAt(this.anchorX, this.anchorZ, sp?.y ?? 0);
    }
    this.horse.group.position.set(this.anchorX, this.anchorY, this.anchorZ);
  }

  applyCameraPresetNow(preset = this.store.camPreset) {
    this.syncPlacementWithMap();
    const cx = this.anchorX;
    const cy = this.anchorY + 0.92;
    const cz = this.anchorZ;

    const cam = this.engine.cam;
    cam.setFollow(false);
    cam.freeOrbitPivot = new THREE.Vector3(cx, cy, cz);

    const placeEyeAndLookAt = (eye: [number, number, number], target: [number, number, number], fov = 30) => {
      const ox = eye[0] - target[0];
      const oy = eye[1] - target[1];
      const oz = eye[2] - target[2];
      const dist = Math.max(0.6, Math.hypot(ox, oy, oz));
      const yaw = Math.atan2(ox, oz);
      const pitch = Math.asin(THREE.MathUtils.clamp(oy / dist, -0.98, 0.98));
      const piv = new THREE.Vector3(target[0], target[1], target[2]);
      cam.setFollow(false);
      cam.freeOrbitPivot = piv;
      cam.sTarget.copy(piv);
      cam.fov = fov;
      cam.persp.fov = fov;
      cam.persp.updateProjectionMatrix();
      cam.setAngles(yaw, pitch, dist, true);
    };

    switch (preset) {
      case 'front':
        placeEyeAndLookAt([cx, this.anchorY + 1.12, cz + 4.65], [cx, this.anchorY + 1.04, cz], 28);
        break;
      case 'sideLeft':
        placeEyeAndLookAt([cx + 4.65, this.anchorY + 1.10, cz + 0.04], [cx, this.anchorY + 1.02, cz + 0.04], 28);
        break;
      case 'sideRight':
        placeEyeAndLookAt([cx - 4.65, this.anchorY + 1.10, cz + 0.04], [cx, this.anchorY + 1.02, cz + 0.04], 28);
        break;
      case 'rear':
        placeEyeAndLookAt([cx, this.anchorY + 1.12, cz - 4.65], [cx, this.anchorY + 1.04, cz], 28);
        break;
      case 'headClose':
        placeEyeAndLookAt([cx + 1.55, this.anchorY + 1.66, cz + 1.78], [cx, this.anchorY + 1.48, cz + 0.56], 32);
        break;
      case 'tackClose':
        placeEyeAndLookAt([cx - 2.75, this.anchorY + 1.52, cz - 0.98], [cx + 0.15, this.anchorY + 1.08, cz - 0.02], 30);
        break;
      case 'hero34':
      default:
        // Sudut ikonik 3/4 depan-kiri persis foto kiri-atas & kanan-atas lembar referensi!
        placeEyeAndLookAt([cx + 3.18, this.anchorY + 1.36, cz + 3.15], [cx, this.anchorY + 1.04, cz + 0.05], 29);
        break;
    }
  }

  update(nowMs: number) {
    const dt = this.lastNow > 0 ? Math.min(0.05, (nowMs - this.lastNow) / 1000) : 0.016;
    this.lastNow = nowMs;

    this.syncPlacementWithMap();

    if (this.store.turntable) {
      this.turntableAngle += dt * 0.65;
    } else {
      this.turntableAngle = 0;
    }
    this.horse.group.rotation.y = this.turntableAngle;

    this.horse.setTheme(this.engine.settings.theme);
    this.horse.setCoat(this.store.coatId);
    this.horse.setHair(this.store.hair);
    this.horse.setTack(this.store.tack);

    // Pose hidup sangat halus (hanya napas dada, kedip mata berkala & gerak telinga lembut bila diaktifkan)
    const p = structuredClone(this.store.pose);
    if (this.store.subtleBreath) {
      const t = nowMs * 0.001;
      p.neckPitch += Math.sin(t * 1.6) * 0.7;
      p.headPitch += Math.sin(t * 1.6 - 0.6) * 0.9;
      p.earPerk += Math.sin(t * 2.3) * 1.8;
      p.tailSwish += Math.sin(t * 1.25) * 2.4;
      const blinkCycle = t % 4.6;
      if (blinkCycle > 4.42) {
        p.blink = Math.sin(((blinkCycle - 4.42) / 0.18) * Math.PI);
      }
    }
    this.horse.setPose(p);

    // Pembanding skala manusia koboi di samping kuda
    if (this.cowboyView && this.cowboyLoco && this.cowboyRig && this.cowboyWardrobe) {
      this.cowboyView.group.visible = this.store.showCowboyScale;
      if (this.store.showCowboyScale) {
        this.cowboyLoco.reset(this.anchorX + 0.92, this.anchorZ + 0.15, -0.25, this.anchorY);
        this.cowboyRig.update(dt, nowMs * 0.001);
        this.cowboyView.setTheme(this.engine.settings.theme);
        this.cowboyView.apply(this.cowboyLoco, this.cowboyRig, 'idle');
        this.cowboyWardrobe.update(this.cowboyRig);
      }
    }

    // Visualisasi titik sendi kuda
    this.dotsGroup.visible = this.store.showJointDots;
    if (this.store.showJointDots) {
      this.horse.group.updateMatrixWorld(true);
      const cj = this.horse.getComputedJoints();
      const toWorld = (localV: THREE.Vector3) => localV.clone().applyMatrix4(this.horse.group.matrixWorld);
      let k = 0;
      for (let i = 0; i < 4; i++) {
        this.jointDots[k++].position.copy(toWorld(cj.top[i]));
        this.jointDots[k++].position.copy(toWorld(cj.mid[i]));
        this.jointDots[k++].position.copy(toWorld(cj.fetlock[i]));
        this.jointDots[k++].position.copy(toWorld(cj.hoof[i]));
      }
      this.horse.bodyGroup.getWorldPosition(this.jointDots[k++].position);
      this.horse.neckGroup.getWorldPosition(this.jointDots[k++].position);
      this.horse.headGroup.getWorldPosition(this.jointDots[k++].position);
    }
  }

  dispose() {
    this.horse.dispose();
    if (this.cowboyView) freeTree(this.cowboyView.group);
    freeTree(this.dotsGroup);
  }
}
