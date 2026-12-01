/**
 * horseRider.ts — Kontroler Naik/Turun Kuda (Mount/Dismount) & Sinkronisasi IK Pengendara ala RDR2 (`Rigmo Max`).
 *
 * Fitur Utama:
 *   1. `Seated Rider IK`: Pinggul mengikuti dudukan pelana (`seat`) dengan peredam pegas sekunder; kedua kaki
 *      menapak tepat di sanggurdi kiri & kanan (`stirrupL/R`) via `solveTwoBone` tanpa menembus perut kuda;
 *      tangan memegang tali kendali (`reinsGrip`); badan condong atletis saat Gallop / Rear-Up; kepala menoleh
 *      mengikuti arah kamera pemain (`camYaw`).
 *   2. `Procedural Mount` (`0.68s`): Kaki menginjak sanggurdi terdekat, tangan mencengkeram tanduk & belakang pelana,
 *      badan melompat melengkung melewati punggung kuda lalu duduk mulus di pelana.
 *   3. `Procedural Dismount` (`0.54s`): Mengayunkan kaki melewati bokong kuda, mendarat di titik tanah bebas-tembok
 *      di samping kuda, lalu menyerahkan kendali tanpa *pop* ke `Locomotion` manusia (`handoffFromExternal`).
 */
import * as THREE from 'three';
import type { ActionMachine } from './actionMachine';
import { DIM } from './dims';
import type { HorseLocomotion } from './horseLocomotion';
import type { HorseModel } from './horseModel';
import type { Locomotion } from './locomotion';
import { clamp, lerp, smoothstep, solveTwoBone, wrapAngle } from './mathx';
import type { Rig } from './rig';
import type { Terrain } from './terrain';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  writeWorldPoseToRig,
  type WorldPose,
} from './worldPose';

const DEG2RAD = Math.PI / 180;
const MOUNT_DURATION = 0.68;
const DISMOUNT_DURATION = 0.54;
/** Jarak fisik sejati tangan koboi menjangkau sanggurdi/pelana di samping perut kuda (~0.74m dari sumbu tengah kuda). */
export const DIRECT_STIRRUP_REACH = 0.46;
/** Batas radius dekat di mana koboi berjalan menghampiri kuda yang menunggu (di atas ini -> panggil 90% kuda : 10% manusia!). */
export const MOUNT_INTERACT_RADIUS = 4.0;

export type RideState = 'unmounted' | 'approaching' | 'mounting' | 'mounted' | 'dismounting';

export class HorseMountController {
  state: RideState = 'unmounted';
  private timer = 0;
  private approachTimeout = 0;
  private isFarRendezvous = false;
  /** Sisi naik/turun: +1 = sisi kiri kuda (+X lokal), -1 = sisi kanan kuda (-X lokal) */
  private activeSide: 1 | -1 = 1;

  private startFootPose: WorldPose = createWorldPose();
  private midVaultPose: WorldPose = createWorldPose();
  private seatedPose: WorldPose = createWorldPose();
  private dismountStandPose: WorldPose = createWorldPose();

  readonly prevRiderPose: WorldPose = createWorldPose();
  readonly curRiderPose: WorldPose = createWorldPose();

  private dismountLandX = 0;
  private dismountLandZ = 0;
  private dismountLandY = 0;
  private dismountYaw = 0;

  // Pegas sekunder pinggul pengendara di atas pelana (memberi bobot fisik alami saat trot/gallop!)
  private riderBounceY = 0;
  private riderBounceVel = 0;
  private prevSeatY = 0;
  private seatInit = false;

  private anchors = {
    seat: new THREE.Vector3(),
    stirrupL: new THREE.Vector3(),
    stirrupR: new THREE.Vector3(),
    reinsGrip: new THREE.Vector3(),
    pommel: new THREE.Vector3(),
    cantle: new THREE.Vector3(),
    bodyQuat: new THREE.Quaternion(),
  };

  private tmpEuler = new THREE.Euler();
  private tmpFwd = new THREE.Vector3();
  private tmpSide = new THREE.Vector3();
  private tmpPole = new THREE.Vector3();
  private tmpTarget = new THREE.Vector3();

  get isActive(): boolean {
    return this.state === 'mounting' || this.state === 'mounted' || this.state === 'dismounting';
  }

  get isApproaching(): boolean {
    return this.state === 'approaching';
  }

  get isMounted(): boolean {
    return this.state === 'mounted';
  }

  /** Hitung titik berdiri fisik tepat di depan sanggurdi kiri (+1) atau kanan (-1) yang bebas tembok. */
  getBestStirrupSpot(
    humanX: number,
    humanZ: number,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): { x: number; z: number; side: 1 | -1; distToSpot: number } {
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);
    const dx = humanX - horseLoco.x;
    const dz = humanZ - horseLoco.z;
    const preferSide: 1 | -1 = dx * cs - dz * sn >= 0 ? 1 : -1;
    const order: [1 | -1, 1 | -1] = [preferSide, (preferSide === 1 ? -1 : 1)];

    let chosenX = horseLoco.x + cs * preferSide * 0.74;
    let chosenZ = horseLoco.z - sn * preferSide * 0.74;
    let chosenSide: 1 | -1 = preferSide;

    for (const s of order) {
      const sx = horseLoco.x + cs * s * 0.74 - sn * 0.02;
      const sz = horseLoco.z - sn * s * 0.74 - cs * 0.02;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(sx, sz, 0.30);
      const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.30, horseLoco.groundY, 0.42);
      if (Math.hypot(c2.x - sx, c2.z - sz) < 0.10) {
        chosenX = c2.x;
        chosenZ = c2.z;
        chosenSide = s;
        break;
      }
    }
    return {
      x: chosenX,
      z: chosenZ,
      side: chosenSide,
      distToSpot: Math.hypot(humanX - chosenX, humanZ - chosenZ),
    };
  }

  /** Apakah koboi BENAR-BENAR sudah berdiri menempel di samping sanggurdi sehingga tangannya sampai ke pelana? */
  isWithinPhysicalMountReach(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): boolean {
    if (humanActions.state !== 'grounded') return false;
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    if (dy >= 0.85 || horseLoco.speed > 0.55) return false;
    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    if (centerDist > 1.12) return false;
    const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
    return spot.distToSpot <= DIRECT_STIRRUP_REACH;
  }

  /** Apakah tombol UI menampilkan konteks "Dekati & Naik Kuda" (jarak dekat <= 4m) vs "Panggil & Naik 90:10" (> 4m)? */
  canMountNow(humanLoco: Locomotion, humanActions: ActionMachine, horseLoco: HorseLocomotion): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;
    const d = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    return d <= MOUNT_INTERACT_RADIUS && dy < 0.95;
  }

  /**
   * Panggil Kuda 90% : 10% ala RDR2 (`[H]` maupun `[E]` dari jauh):
   * Manusia ikut berjalan menghampiri **10%** jarak ke arah kuda, sedangkan kuda berlari menghampiri **90%** sisanya!
   */
  triggerRendezvous90_10(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): { meetX: number; meetZ: number } {
    const dx = horseLoco.x - humanLoco.x;
    const dz = horseLoco.z - humanLoco.z;
    const totalDist = Math.hypot(dx, dz);
    if (totalDist < 1.35) {
      return { meetX: humanLoco.x, meetZ: humanLoco.z };
    }

    // Titik temu 10% dari posisi manusia menuju kuda (90% ditempuh oleh kuda!)
    const rawMeetX = humanLoco.x + dx * 0.10;
    const rawMeetZ = humanLoco.z + dz * 0.10;
    terrain.refY = humanLoco.groundS.value;
    const c1 = terrain.collideCircle(rawMeetX, rawMeetZ, 0.34);
    const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.34, humanLoco.groundS.value, 0.45);
    const meetX = c2.x;
    const meetZ = c2.z;

    if (humanActions.state === 'grounded' && Math.hypot(meetX - humanLoco.x, meetZ - humanLoco.z) > 0.18) {
      humanLoco.moveTo(meetX, meetZ, 1.95, false);
    }
    const yawToHorse = Math.atan2(dx, dz);
    horseLoco.whistleCallNear(meetX, meetZ, yawToHorse);
    return { meetX, meetZ };
  }

  /** Batalkan jalan mendekat otomatis bila pemain menekan tombol gerak manual WASD / Space. */
  cancelApproach(horseLoco?: HorseLocomotion) {
    if (this.state === 'approaching') {
      this.state = 'unmounted';
      this.approachTimeout = 0;
      this.isFarRendezvous = false;
      if (horseLoco) horseLoco.isMountedOrBusy = false;
    }
  }

  /** Mulai animasi memanjat pelana (HANYA dipanggil saat koboi sudah menempel fisik di depan sanggurdi!). */
  private beginClimbImmediate(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    side: 1 | -1
  ): boolean {
    this.activeSide = side;
    humanLoco.stopCommand();
    horseLoco.stopCommand();
    horseLoco.isMountedOrBusy = true;

    copyWorldPose(this.startFootPose, humanActions.curWorldPose);
    copyWorldPose(this.curRiderPose, humanActions.curWorldPose);
    copyWorldPose(this.prevRiderPose, humanActions.curWorldPose);

    this.seatInit = false;
    this.riderBounceY = 0;
    this.riderBounceVel = 0;
    this.timer = 0;
    this.state = 'mounting';

    horseLoco.applyToModel(horseModel, 1);
    return true;
  }

  /**
   * Aksi `[E]` Naik Kuda Rasional ala RDR2:
   *  1. Bila sudah berdiri tepat di jangkauan tangan depan sanggurdi (`<= 0.46m` dari sanggurdi): langsung animasi memanjat naik!
   *  2. Bila agak jauh (`<= 4.0m`): koboi berjalan menghampiri sanggurdi dulu sampai benar-benar terjangkau, baru animasi naik!
   *  3. Bila jauh (`> 4.0m`): koboi berjalan `10%` mendekat + bersiul sementara kuda berlari `90%` menghampiri, lalu bertemu di sanggurdi & naik!
   */
  tryMount(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel
  ): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;

    const terrain = horseLoco.terrain;
    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      return this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side);
    }

    const totalDist = Math.hypot(horseLoco.x - humanLoco.x, horseLoco.z - humanLoco.z);
    this.state = 'approaching';
    this.approachTimeout = 0;

    if (totalDist > MOUNT_INTERACT_RADIUS) {
      // Jauh -> skema RDR2 90% Kuda : 10% Manusia!
      this.triggerRendezvous90_10(humanLoco, humanActions, horseLoco, terrain);
      this.isFarRendezvous = true;
    } else {
      // Dekat-menengah (mis. 1.5m - 4.0m) -> kuda berhenti menunggu, manusia jalan kaki mendekat sampai menyentuh sanggurdi!
      this.isFarRendezvous = false;
      horseLoco.stopCommand();
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const walkOrJog = spot.distToSpot > 2.1;
      humanLoco.moveTo(spot.x, spot.z, walkOrJog ? 3.2 : 2.05, walkOrJog);
    }
    return true;
  }

  /** Step 120Hz saat koboi masih berjalan kaki mendekati sanggurdi (`state === 'approaching'`). */
  stepApproach(
    dt: number,
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    terrain: Terrain
  ): boolean {
    if (this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') {
      this.cancelApproach(horseLoco);
      return false;
    }

    this.approachTimeout += dt;
    if (this.approachTimeout > 14.0) {
      this.cancelApproach(horseLoco);
      return false;
    }

    // Begitu tangan koboi sudah benar-benar sampai di depan sanggurdi & kuda sudah pelan/berhenti -> mulai memanjat pelana!
    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side);
      return true;
    }

    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    // Saat kuda sudah tiba dekat titik temu (< 2.8m), arahkan langkah terakhir koboi tepat ke sanggurdi terdekat!
    if (!this.isFarRendezvous || (centerDist < 2.85 && horseLoco.speed < 1.2)) {
      this.isFarRendezvous = false;
      if (horseLoco.speed < 0.85) horseLoco.stopCommand();
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const runStep = spot.distToSpot > 2.2;
      humanLoco.moveTo(spot.x, spot.z, runStep ? 3.1 : 1.95, runStep);
    }
    return false;
  }

  /** Mulai animasi turun dari kuda (`[E]`). */
  tryDismount(horseLoco: HorseLocomotion, terrain: Terrain): boolean {
    if (this.state !== 'mounted') return false;

    horseLoco.stopCommand();
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);

    // Cari sisi pendaratan bebas tembok (utamakan kiri koboi +1, fallback kanan -1)
    let chosenSide: 1 | -1 = 1;
    let landX = horseLoco.x + cs * 0.88;
    let landZ = horseLoco.z - sn * 0.88;

    for (const side of [1, -1] as const) {
      const cx = horseLoco.x + cs * side * 0.88;
      const cz = horseLoco.z - sn * side * 0.88;
      terrain.refY = horseLoco.groundY;
      const col = terrain.collideCircle(cx, cz, 0.32);
      if (Math.hypot(col.x - cx, col.z - cz) < 0.08) {
        chosenSide = side;
        landX = col.x;
        landZ = col.z;
        break;
      }
    }

    this.activeSide = chosenSide;
    this.dismountLandX = landX;
    this.dismountLandZ = landZ;
    this.dismountLandY = terrain.heightAt(landX, landZ, horseLoco.groundY);
    this.dismountYaw = horseLoco.heading;

    this.buildStandingGroundPose(
      this.dismountLandX,
      this.dismountLandY,
      this.dismountLandZ,
      this.dismountYaw,
      this.dismountStandPose
    );

    this.timer = 0;
    this.state = 'dismounting';
    return true;
  }

  /** Paksa lepas instan (mis. saat tombol Reset / Teleport ditekan). */
  forceUnmounted(horseLoco: HorseLocomotion) {
    this.state = 'unmounted';
    this.timer = 0;
    this.approachTimeout = 0;
    this.isFarRendezvous = false;
    this.seatInit = false;
    horseLoco.isMountedOrBusy = false;
  }

  /** Bangun `WorldPose` berdiri netral di titik tanah `(x, groundY, z)` untuk target pendaratan dismount. */
  private buildStandingGroundPose(x: number, groundY: number, z: number, yaw: number, out: WorldPose) {
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    out.groundY = groundY;
    out.pelvis.set(x, groundY + DIM.ankleH + DIM.L, z);
    out.torsoQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    out.headQ.copy(out.torsoQ);
    rebuildDerivedJoints(out);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const ax = x + side * DIM.hipHalf * cs;
      const az = z - side * DIM.hipHalf * sn;
      this.tmpTarget.set(ax, groundY + DIM.ankleH, az);
      this.tmpPole.set(sn, 0.1, cs).normalize();
      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);
      out.toe[i].set(out.ankle[i].x + sn * DIM.footLen, out.ankle[i].y, out.ankle[i].z + cs * DIM.footLen);

      const hx = x + side * (DIM.shoulderHalf + 0.03) * cs + sn * 0.05;
      const hz = z - side * (DIM.shoulderHalf + 0.03) * sn + cs * 0.05;
      this.tmpTarget.set(hx, groundY + DIM.ankleH + DIM.L - 0.04, hz);
      this.tmpPole.set(side * cs * 0.35 - sn, -0.1, -side * sn * 0.35 - cs).normalize();
      solveTwoBone(out.shoulder[i], this.tmpTarget, DIM.upperArm, DIM.foreArm, this.tmpPole, out.elbow[i], out.hand[i]);
    }
    rebuildDerivedJoints(out);
  }

  /**
   * Menghitung `WorldPose` pengendara yang sedang duduk di pelana dengan IK sanggurdi, kendali tangan,
   * pegas pantul pelana sekunder, condong badan sesuai kecepatan kuda, & lirikan kamera.
   */
  private computeSeatedPose(
    dt: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number,
    out: WorldPose
  ) {
    horseModel.getRiderWorldAnchors(this.anchors);
    const seat = this.anchors.seat;

    if (!this.seatInit) {
      this.prevSeatY = seat.y;
      this.seatInit = true;
    }
    const seatVelY = (seat.y - this.prevSeatY) / Math.max(dt, 1e-4);
    this.prevSeatY = seat.y;

    // Pegas teredam sekunder agar pinggul koboi sedikit menyusul pantulan pelana secara organik!
    const springK = 145;
    const dampC = 19;
    this.riderBounceVel += (-springK * this.riderBounceY - dampC * this.riderBounceVel - seatVelY * 0.28) * dt;
    this.riderBounceY = clamp(this.riderBounceY + this.riderBounceVel * dt, -0.055, 0.065);

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const spd = horseLoco.speed;
    const wTrot = smoothstep(1.85, 2.75, spd);
    const wGallop = smoothstep(4.25, 5.45, spd);

    // Condong maju atletis ala RDR2 (tegak rileks saat diam/jalan, seimbang gagah saat berdiri Ferrari Rear-Up tanpa menabrak leher kuda!)
    let forwardLeanDeg = horseLoco.gaitLabel === 'back' ? -4 : lerp(lerp(4, 11, wTrot), 20, wGallop);
    if (horseLoco.isRearing) {
      forwardLeanDeg = 12;
    } else if (horseLoco.isAirborne) {
      forwardLeanDeg = 22;
    }

    // Ayunan halus punggung pengendara menyerap gelombang gallop
    const gallopAbsorb = wGallop * Math.sin(horseLoco.phase * Math.PI * 2) * 3.5;
    const pitchComp = horseLoco.isRearing ? -horseLoco.curSnap.bodyPitchDeg * 0.12 : -horseLoco.curSnap.bodyPitchDeg * 0.32;
    const totalTorsoPitchRad = (forwardLeanDeg + gallopAbsorb + pitchComp) * DEG2RAD;
    const totalTorsoRollRad = -horseLoco.curSnap.bodyRollDeg * 0.75 * DEG2RAD;

    // Dudukan pelvis tepat di tengah lekuk pelana kulit (antara pommel depan & cantle belakang)
    const rearSeatBack = horseLoco.isRearing ? -0.075 : -0.035;
    out.groundY = horseLoco.groundY;
    out.pelvis
      .copy(seat)
      .addScaledVector(this.tmpFwd, rearSeatBack)
      .setY(seat.y + 0.038 + this.riderBounceY + wGallop * 0.022);

    // Di konvensi Rigmo: rotasi X positif mencondongkan badan maju ke +Z lokal
    this.tmpEuler.set(totalTorsoPitchRad, hYaw, totalTorsoRollRad, 'YXZ');
    out.torsoQ.setFromEuler(this.tmpEuler);

    // Kepala menoleh halus mengikuti arah pandang kamera pemain (dibatasi ±68° agar tetap natural)
    const lookDiff = clamp(wrapAngle(camLookYaw + Math.PI - hYaw), -1.18, 1.18);
    this.tmpEuler.set(0.06, wrapAngle(hYaw + lookDiff * 0.65), 0, 'YXZ');
    out.headQ.setFromEuler(this.tmpEuler);

    rebuildDerivedJoints(out);

    // ── IK KEDUA KAKI KE SANGGURDI KUNINGAN (Lutut mengapit pelana tanpa tembus perut kuda!) ──
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const st = i === 0 ? this.anchors.stirrupL : this.anchors.stirrupR;

      // Pergelangan kaki sedikit di atas & belakang tread sanggurdi agar tengah telapak masuk ke sanggurdi
      this.tmpTarget
        .copy(st)
        .addScaledVector(this.tmpSide, side * 0.025)
        .addScaledVector(this.tmpFwd, -0.05)
        .setY(st.y + DIM.ankleH * 0.85);

      // Pole lutut mengarah maju (+fwd) & keluar samping (±side * 0.72) agar paha memeluk barrel kuda dengan rapi!
      this.tmpPole
        .copy(this.tmpFwd)
        .multiplyScalar(0.85)
        .addScaledVector(this.tmpSide, side * 0.72)
        .setY(0.18)
        .normalize();

      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);

      // Ujung sepatu bot mengarah maju & sedikit keluar (12°) khas koboi
      out.toe[i]
        .copy(out.ankle[i])
        .addScaledVector(this.tmpFwd, DIM.footLen * 0.96)
        .addScaledVector(this.tmpSide, side * DIM.footLen * 0.20)
        .setY(out.ankle[i].y + 0.012);
    }

    // ── IK KEDUA TANGAN MEMEGANG KENDALI KULIT DI ATAS TANDUK PELANA ──
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      if (i === 1 && (wGallop > 0.45 || horseLoco.isRearing)) {
        // Saat memacu kencang / meringkik ala RDR2: tangan kiri pegang kendali, tangan kanan mengayun penyeimbang koboi!
        const wave = Math.sin(horseLoco.phase * Math.PI * 2) * 0.05 * wGallop;
        this.tmpTarget
          .copy(out.shoulder[i])
          .addScaledVector(this.tmpSide, -0.18)
          .addScaledVector(this.tmpFwd, 0.12)
          .setY(out.shoulder[i].y + (horseLoco.isRearing ? 0.18 : -0.08 + wave));
      } else {
        // Kedua tangan menggenggam tali kendali di depan tanduk pelana
        this.tmpTarget
          .copy(this.anchors.reinsGrip)
          .addScaledVector(this.tmpSide, side * 0.052)
          .setY(this.anchors.reinsGrip.y + 0.025);
      }

      this.tmpPole
        .copy(this.tmpSide)
        .multiplyScalar(side * 0.65)
        .addScaledVector(this.tmpFwd, -0.75)
        .setY(-0.25)
        .normalize();

      solveTwoBone(out.shoulder[i], this.tmpTarget, DIM.upperArm, DIM.foreArm, this.tmpPole, out.elbow[i], out.hand[i]);
    }

    rebuildDerivedJoints(out);
  }

  /** Membuat pose antara saat memanjat sanggurdi (`u ≈ 0.42`) agar busur naik ke pelana terlihat nyata! */
  private computeMidVaultPose(horseLoco: HorseLocomotion, out: WorldPose) {
    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const side = this.activeSide;
    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;

    out.groundY = horseLoco.groundY;
    // Pinggul terangkat di samping atas pelana saat melompat mengayunkan kaki kanan melewati bokong kuda
    out.pelvis
      .copy(this.anchors.seat)
      .addScaledVector(this.tmpSide, side * 0.24)
      .addScaledVector(this.tmpFwd, -0.10)
      .setY(this.anchors.seat.y + 0.14);

    // Badan menghadap serong ke pelana kuda sambil condong maju
    const vaultYaw = wrapAngle(hYaw - side * 0.55);
    this.tmpEuler.set(0.32, vaultYaw, -side * 0.18, 'YXZ');
    out.torsoQ.setFromEuler(this.tmpEuler);
    out.headQ.copy(out.torsoQ);
    rebuildDerivedJoints(out);

    // Kaki tumpu menginjak sanggurdi, kaki satunya terangkat melewati punggung belakang kuda!
    const stepFootIdx = side === 1 ? 0 : 1;
    const swingFootIdx = 1 - stepFootIdx;

    out.ankle[stepFootIdx].copy(nearStirrup).setY(nearStirrup.y + DIM.ankleH);
    out.toe[stepFootIdx].copy(out.ankle[stepFootIdx]).addScaledVector(this.tmpFwd, DIM.footLen);

    out.ankle[swingFootIdx]
      .copy(this.anchors.cantle)
      .addScaledVector(this.tmpFwd, -0.18)
      .addScaledVector(this.tmpSide, side * 0.08)
      .setY(this.anchors.cantle.y + 0.12);
    out.toe[swingFootIdx].copy(out.ankle[swingFootIdx]).addScaledVector(this.tmpFwd, DIM.footLen);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      this.tmpTarget.copy(out.ankle[i]);
      this.tmpPole.copy(this.tmpFwd).addScaledVector(this.tmpSide, s * 0.5).setY(0.2).normalize();
      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);
      out.toe[i].copy(out.ankle[i]).addScaledVector(this.tmpFwd, DIM.footLen);
    }

    // Tangan mencengkeram Pommel (tanduk depan) & Cantle (sandaran belakang pelana)!
    const frontHandIdx = side === 1 ? 0 : 1;
    const rearHandIdx = 1 - frontHandIdx;
    out.hand[frontHandIdx].copy(this.anchors.pommel);
    out.hand[rearHandIdx].copy(this.anchors.cantle);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      this.tmpTarget.copy(out.hand[i]);
      this.tmpPole.copy(this.tmpSide).multiplyScalar(s * 0.7).addScaledVector(this.tmpFwd, -0.5).setY(-0.2).normalize();
      solveTwoBone(out.shoulder[i], this.tmpTarget, DIM.upperArm, DIM.foreArm, this.tmpPole, out.elbow[i], out.hand[i]);
    }
    rebuildDerivedJoints(out);
  }

  /** Step 120Hz: mengupdate transisi Mount / Seated / Dismount & menyinkronkan posisi manusia. */
  step(
    dt: number,
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number
  ) {
    if (!this.isActive) {
      horseLoco.isMountedOrBusy = false;
      return;
    }

    horseLoco.isMountedOrBusy = true;
    copyWorldPose(this.prevRiderPose, this.curRiderPose);

    // Selalu hitung pose duduk pelana terkini (juga mengisi `this.anchors`)
    this.computeSeatedPose(dt, horseLoco, horseModel, camLookYaw, this.seatedPose);

    if (this.state === 'mounting') {
      this.timer += dt;
      const u = clamp(this.timer / MOUNT_DURATION, 0, 1);
      this.computeMidVaultPose(horseLoco, this.midVaultPose);

      if (u < 0.45) {
        const t1 = smoothstep(0, 0.45, u);
        blendWorldPoses(this.startFootPose, this.midVaultPose, t1, this.curRiderPose);
      } else {
        const t2 = smoothstep(0.45, 1.0, u);
        blendWorldPoses(this.midVaultPose, this.seatedPose, t2, this.curRiderPose);
      }

      if (u >= 1) {
        this.state = 'mounted';
        copyWorldPose(this.curRiderPose, this.seatedPose);
      }
    } else if (this.state === 'mounted') {
      copyWorldPose(this.curRiderPose, this.seatedPose);
    } else if (this.state === 'dismounting') {
      this.timer += dt;
      const u = clamp(this.timer / DISMOUNT_DURATION, 0, 1);
      this.computeMidVaultPose(horseLoco, this.midVaultPose);

      if (u < 0.46) {
        const t1 = smoothstep(0, 0.46, u);
        blendWorldPoses(this.seatedPose, this.midVaultPose, t1, this.curRiderPose);
      } else {
        const t2 = smoothstep(0.46, 1.0, u);
        blendWorldPoses(this.midVaultPose, this.dismountStandPose, t2, this.curRiderPose);
      }

      if (u >= 1) {
        // Selesai turun: serahkan posisi berdiri mulus ke `Locomotion` manusia tanpa lompatan/pop!
        this.state = 'unmounted';
        horseLoco.isMountedOrBusy = false;
        const wp = this.dismountStandPose;
        humanLoco.handoffFromExternal({
          x: this.dismountLandX,
          z: this.dismountLandZ,
          y: this.dismountLandY,
          vx: 0,
          vz: 0,
          heading: this.dismountYaw,
          leftAnkle: { x: wp.ankle[0].x, z: wp.ankle[0].z },
          rightAnkle: { x: wp.ankle[1].x, z: wp.ankle[1].z },
        });
        humanActions.state = 'grounded';
        copyWorldPose(humanActions.curWorldPose, wp);
        copyWorldPose(humanActions.prevWorldPose, wp);
        writeWorldPoseToRig(wp, humanLoco, humanRig);
        return;
      }
    }

    // Selama sedang mounting / mounted / dismounting, sinkronkan koordinat root `humanLoco` & `humanActions`
    // ke posisi pinggul pengendara supaya bayangan, kamera, dan kolisi tetap tahu di mana manusia berada!
    humanLoco.x = this.curRiderPose.pelvis.x;
    humanLoco.z = this.curRiderPose.pelvis.z;
    humanLoco.groundS.value = horseLoco.groundY;
    humanLoco.heading = horseLoco.heading;
    humanLoco.vx = horseLoco.vx;
    humanLoco.vz = horseLoco.vz;
    copyWorldPose(humanActions.prevWorldPose, this.prevRiderPose);
    copyWorldPose(humanActions.curWorldPose, this.curRiderPose);
    writeWorldPoseToRig(this.curRiderPose, humanLoco, humanRig);
  }
}
