/**
 * npcs.ts — Sistem NPC Pejalan Kaki Prosedural & Resolusi Tabrakan Antar-Karakter (Badan + Kepala):
 *   1. Setiap NPC memiliki otak `Locomotion` + `Rig` + `ActionMachine` + `StickmanView` utuh (bisa naik/turun tangga,
 *      terdorong ke segala arah secara prosedural, tersandung, ragdoll saat ditabrak kencang/lompat/kena hazard,
 *      lalu bangkit `revive` otomatis dan melanjutkan patroli!).
 *   2. Bounding volume karakter terdiri dari **Badan (Torso Capsule)** DAN **Kepala (Head Sphere)**:
 *      - Saat dua karakter bertabrakan di darat dengan kecepatan jalan biasa: karakter pasif didorong ke arah berlawanan
 *        menggunakan **langkah kaki prosedural mulus ke segala arah (`applyBodyPush`: mundur, menyamping, serong, maju)**
 *        tanpa memutar paksa arah hadap badannya!
 *      - Saat salah satu karakter melompat/di udara (Aturan #3) atau menabrak lari kencang (Aturan #1): memicu Ragdoll!
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { BODY_R, GAIT, Locomotion } from './locomotion';
import { Rig } from './rig';
import { ActionMachine } from './actionMachine';
import { StickmanView } from './view';
import type { DynamicCollider } from './ragdoll';
import type { Terrain } from './terrain';
import type { NavSystem } from './nav';
import type { SceneTheme } from './world';
import { clamp } from './mathx';

export interface CharacterActor {
  id: string;
  loco: Locomotion;
  rig: Rig;
  actions: ActionMachine;
  /** Bila NPC sedang mengalah/didorong pasif, tunda perintah patroli sebentar agar langkah mundur/strafe mulus! */
  yieldTimer?: number;
}

export interface NpcWaypoint {
  x: number;
  z: number;
  speed: number;
  pause?: number;
}

export interface ArenaNpc extends CharacterActor {
  name: string;
  shirtHex: number;
  view: StickmanView | null;
  route: NpcWaypoint[];
  wpIdx: number;
  pauseTimer: number;
  yieldTimer: number;
}

const ARENA_NPC_SPECS: Array<{
  id: string;
  name: string;
  shirtHex: number;
  startX: number;
  startZ: number;
  headingDeg: number;
  route: NpcWaypoint[];
}> = [
  {
    id: 'npc_riko',
    name: 'Riko',
    shirtHex: 0x10b981, // hijau zamrud — berpatroli di sekitar tengah panggung dekat titik spawn pemain!
    startX: 2.2,
    startZ: 3.4,
    headingDeg: -90,
    route: [
      { x: -3.2, z: 3.2, speed: 1.55, pause: 1.4 },
      { x: -3.2, z: 0.2, speed: 1.65, pause: 1.0 },
      { x: 3.0, z: 0.4, speed: 1.6, pause: 1.2 },
      { x: 2.6, z: 3.6, speed: 1.55, pause: 1.5 },
    ],
  },
  {
    id: 'npc_bima',
    name: 'Bima',
    shirtHex: 0xf59e0b, // kuning amber — naik-turun teras pendek & tangga selatan (demo step-up & step-down!)
    startX: -6.5,
    startZ: 14.5,
    headingDeg: 90,
    route: [
      { x: 1.8, z: 14.5, speed: 1.75, pause: 0.9 },
      { x: 1.8, z: 10.2, speed: 1.7, pause: 0.8 },
      { x: -6.8, z: 10.2, speed: 1.85, pause: 0.8 },
      { x: -6.8, z: 14.5, speed: 1.7, pause: 1.1 },
    ],
  },
  {
    id: 'npc_sari',
    name: 'Sari',
    shirtHex: 0xec4899, // magenta — naik tangga berundak ke dek +1.62m lalu turun lewat tanjakan Hermite!
    startX: 3.6,
    startZ: -4.8,
    headingDeg: 90,
    route: [
      { x: 9.5, z: -4.8, speed: 1.85, pause: 1.0 },
      { x: 9.5, z: -2.1, speed: 1.75, pause: 0.5 },
      { x: 0.8, z: -2.1, speed: 2.1, pause: 1.0 },
      { x: 3.6, z: -4.8, speed: 1.8, pause: 0.8 },
    ],
  },
  {
    id: 'npc_doni',
    name: 'Doni',
    shirtHex: 0x8b5cf6, // ungu — berjalan di sekitar koridor tembok & jembatan dekat zona rintangan bergerak
    startX: 10.5,
    startZ: 8.2,
    headingDeg: 0,
    route: [
      { x: 11.5, z: 14.2, speed: 1.8, pause: 1.2 },
      { x: 11.5, z: 20.4, speed: 1.9, pause: 1.2 },
      { x: 8.2, z: 14.0, speed: 1.75, pause: 1.0 },
      { x: 10.5, z: 8.2, speed: 1.75, pause: 1.2 },
    ],
  },
];

const _colTmp = { x: 0, z: 0, nx: 0, nz: 0, hit: false };

export class ArenaNpcManager {
  npcs: ArenaNpc[] = [];
  enabled = true;

  constructor(
    terrain: Terrain,
    nav: NavSystem | null,
    scene: THREE.Scene | null,
    theme: SceneTheme = 'light'
  ) {
    for (const sp of ARENA_NPC_SPECS) {
      const loco = new Locomotion(terrain);
      loco.nav = nav;
      const g0 = terrain.heightAt(sp.startX, sp.startZ, 0);
      loco.reset(sp.startX, sp.startZ, (sp.headingDeg * Math.PI) / 180, g0);
      const rig = new Rig(loco);
      const actions = new ActionMachine(loco, rig);

      let view: StickmanView | null = null;
      if (scene) {
        view = new StickmanView();
        view.setShirtColor(sp.shirtHex);
        view.setTheme(theme);
        view.apply(loco, rig, 'idle');
        scene.add(view.group);
      }

      this.npcs.push({
        id: sp.id,
        name: sp.name,
        shirtHex: sp.shirtHex,
        loco,
        rig,
        actions,
        view,
        route: sp.route,
        wpIdx: 0,
        pauseTimer: 0.4,
        yieldTimer: 0,
      });
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    for (const n of this.npcs) {
      if (n.view) n.view.group.visible = on;
    }
  }

  setTheme(theme: SceneTheme) {
    for (const n of this.npcs) {
      if (n.view) n.view.setTheme(theme);
    }
  }

  /** Step AI patroli & simulasi 120 Hz untuk seluruh NPC Arena. */
  step(dt: number, hazardColliders?: DynamicCollider[]) {
    if (!this.enabled) return;

    for (const n of this.npcs) {
      // Selama sedang didorong pasif / ragdoll / revive, jangan timpa perintah dengan patroli
      if (n.actions.state !== 'grounded') {
        n.yieldTimer = 0.45;
      } else if (n.yieldTimer > 0) {
        n.yieldTimer = Math.max(0, n.yieldTimer - dt);
      } else {
        const wp = n.route[n.wpIdx];
        const dist = Math.hypot(wp.x - n.loco.x, wp.z - n.loco.z);
        if (dist < 0.45 || n.loco.cmd.mode === 'none') {
          if (dist < 0.55) {
            n.loco.stopCommand();
            n.pauseTimer -= dt;
            if (n.pauseTimer <= 0) {
              n.wpIdx = (n.wpIdx + 1) % n.route.length;
              const nextWp = n.route[n.wpIdx];
              n.pauseTimer = nextWp.pause ?? 0.8;
              n.loco.moveTo(nextWp.x, nextWp.z, nextWp.speed);
            }
          } else {
            n.loco.moveTo(wp.x, wp.z, wp.speed);
          }
        }
      }

      n.actions.step(dt, hazardColliders);
    }
  }

  updateViews(visibleOverride = true) {
    const show = this.enabled && visibleOverride;
    for (const n of this.npcs) {
      if (!n.view) continue;
      n.view.group.visible = show;
      if (show) n.view.apply(n.loco, n.rig, 'idle');
    }
  }

  dispose(scene: THREE.Scene) {
    for (const n of this.npcs) {
      if (n.view) scene.remove(n.view.group);
    }
    this.npcs = [];
  }
}

/**
 * Resolusi Tabrakan 3D Berbasis Bounding Volume **BADAN (Torso)** + **KEPALA (Head)** antar semua karakter aktif:
 *  - Mengukur tumpang-tindih kapsul torso (`pelvis..neckBase`, r = 0.21m) dan bola kepala (`headC`, r = 0.21m).
 *  - Bila salah satu sedang di udara / melompat (Aturan #3): langsung memicu Ragdoll!
 *  - Bila ditabrak sprint kencang (`>= ragdollImpulseMin`, Aturan #1): karakter yang ditabrak terpental Ragdoll!
 *  - Bila bertabrakan jalan/jogging/diam biasa: karakter pasif digerakkan ke arah berlawanan memakai
 *    **langkah kaki prosedural mulus ke segala arah (`applyBodyPush`: mundur, menyamping, serong, maju)**!
 */
export function resolveCharacterCollisions(actors: CharacterActor[], terrain: Terrain) {
  const n = actors.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const A = actors[i];
      const B = actors[j];

      // Abaikan pasangan yang keduanya sedang ragdoll (sudah ditangani partikel ragdoll masing-masing)
      if (A.actions.state === 'ragdoll' && B.actions.state === 'ragdoll') continue;

      const wpA = A.actions.curWorldPose;
      const wpB = B.actions.curWorldPose;

      // Bounding parts karakter = [Torso, Head]
      // Torso diwakili 2 bola bertumpuk (pinggul-perut & dada) + 1 bola Kepala → membungkus badan & kepala secara akurat!
      const partsA = [
        { x: wpA.pelvis.x, y: wpA.pelvis.y + 0.08, z: wpA.pelvis.z, r: 0.205 },
        { x: wpA.neckBase.x, y: wpA.neckBase.y - 0.05, z: wpA.neckBase.z, r: 0.215 },
        { x: wpA.headC.x, y: wpA.headC.y, z: wpA.headC.z, r: DIM.headR + 0.022 },
      ];
      const partsB = [
        { x: wpB.pelvis.x, y: wpB.pelvis.y + 0.08, z: wpB.pelvis.z, r: 0.205 },
        { x: wpB.neckBase.x, y: wpB.neckBase.y - 0.05, z: wpB.neckBase.z, r: 0.215 },
        { x: wpB.headC.x, y: wpB.headC.y, z: wpB.headC.z, r: DIM.headR + 0.022 },
      ];

      let bestPen = 0;
      let hitNx = 0;
      let hitNz = 0;
      let hitX = 0;
      let hitY = 0;
      let hitZ = 0;

      for (const pa of partsA) {
        for (const pb of partsB) {
          const dx = pb.x - pa.x;
          const dy = pb.y - pa.y;
          const dz = pb.z - pa.z;
          const sumR = pa.r + pb.r;
          // Cek irisan vertikal 3D antara segmen badan/kepala A dan B
          if (Math.abs(dy) >= sumR * 0.96) continue;
          const dXZ = Math.hypot(dx, dz);
          const effHorizR = Math.sqrt(Math.max(0.04, sumR * sumR - dy * dy * 0.65));
          const pen = effHorizR - dXZ;
          if (pen > bestPen) {
            bestPen = pen;
            if (dXZ > 1e-5) {
              hitNx = dx / dXZ; // arah dari A menuju B
              hitNz = dz / dXZ;
            } else {
              hitNx = 1;
              hitNz = 0;
            }
            hitX = 0.5 * (pa.x + pb.x);
            hitY = 0.5 * (pa.y + pb.y);
            hitZ = 0.5 * (pa.z + pb.z);
          }
        }
      }

      if (bestPen <= 0) continue;

      const aAir = A.actions.state === 'airborne' || A.actions.state === 'jump_anticipation';
      const bAir = B.actions.state === 'airborne' || B.actions.state === 'jump_anticipation';
      const avx = aAir ? A.actions.airVx : A.loco.vx;
      const avz = aAir ? A.actions.airVz : A.loco.vz;
      const bvx = bAir ? B.actions.airVx : B.loco.vx;
      const bvz = bAir ? B.actions.airVz : B.loco.vz;

      // Kecepatan saling mendekat sepanjang normal A -> B
      const closing = (avx - bvx) * hitNx + (avz - bvz) * hitNz;

      // 1) Aturan #3: Siapa pun yang sedang lompat/di udara & bersentuhan dengan karakter lain langsung Ragdoll!
      if (aAir || bAir) {
        if (aAir && A.actions.state !== 'ragdoll') {
          const s = Math.max(2.0, closing + 1.0);
          A.actions.applyImpact({
            vx: -hitNx * s + bvx * 0.35,
            vy: 0.15,
            vz: -hitNz * s + bvz * 0.35,
            hitPoint: [hitX, hitY, hitZ],
            forceRagdoll: true,
          });
        }
        if (bAir && B.actions.state !== 'ragdoll') {
          const s = Math.max(2.0, closing + 1.0);
          B.actions.applyImpact({
            vx: hitNx * s + avx * 0.35,
            vy: 0.15,
            vz: hitNz * s + avz * 0.35,
            hitPoint: [hitX, hitY, hitZ],
            forceRagdoll: true,
          });
        }
        // Dorong juga karakter yang di darat secara prosedural agar bereaksi terhadap tabrakan udara!
        if (!bAir && B.actions.state === 'grounded') {
          B.yieldTimer = 0.45;
          B.loco.stopCommand();
          B.loco.applyBodyPush(hitNx * Math.max(1.4, closing * 0.6), hitNz * Math.max(1.4, closing * 0.6));
        }
        if (!aAir && A.actions.state === 'grounded') {
          A.yieldTimer = 0.45;
          A.loco.stopCommand();
          A.loco.applyBodyPush(-hitNx * Math.max(1.4, closing * 0.6), -hitNz * Math.max(1.4, closing * 0.6));
        }
        continue;
      }

      // Bila salah satu sudah ragdoll di lantai, pisahkan yang berdiri supaya tidak menginjak menembus badan
      if (A.actions.state === 'ragdoll' || B.actions.state === 'ragdoll') {
        const upright = A.actions.state === 'ragdoll' ? B : A;
        const sign = A.actions.state === 'ragdoll' ? 1 : -1;
        upright.loco.x += sign * hitNx * bestPen * 0.6;
        upright.loco.z += sign * hitNz * bestPen * 0.6;
        continue;
      }

      // 2) Aturan #1: Tabrakan Sprint Keras (`closing >= ragdollImpulseMin`) → Karakter yang ditabrak terpental Ragdoll!
      const ragMin = Math.min(A.actions.config.ragdollImpulseMin, B.actions.config.ragdollImpulseMin);
      if (closing >= ragMin) {
        const aPush = Math.max(0, avx * hitNx + avz * hitNz);
        const bPush = Math.max(0, -(bvx * hitNx + bvz * hitNz));
        if (aPush >= bPush) {
          B.actions.applyImpact({
            vx: hitNx * closing * 0.92,
            vy: 0.3,
            vz: hitNz * closing * 0.92,
            hitPoint: [hitX, hitY, hitZ],
            forceRagdoll: true,
          });
          A.actions.applyImpact({ vx: -hitNx * 2.2, vy: 0.1, vz: -hitNz * 2.2 });
        } else {
          A.actions.applyImpact({
            vx: -hitNx * closing * 0.92,
            vy: 0.3,
            vz: -hitNz * closing * 0.92,
            hitPoint: [hitX, hitY, hitZ],
            forceRagdoll: true,
          });
          B.actions.applyImpact({ vx: hitNx * 2.2, vy: 0.1, vz: hitNz * 2.2 });
        }
        continue;
      }

      // 3) Tabrakan Jalan / Jogging / Berdiri Biasa → PISAHKAN TANPA TEMBUS + GERAKKAN KARAKTER PASIF KE ARAH BERLAWANAN SECARA PROSEDURAL!
      const aTowardB = Math.max(0, avx * hitNx + avz * hitNz);
      const bTowardA = Math.max(0, -(bvx * hitNx + bvz * hitNz));
      const sumToward = aTowardB + bTowardA;

      // Bobot siapa yang pasif terdorong (`wB` = porsi dorongan yang diterima B; `wA` = porsi yang diterima A)
      let wB = 0.5;
      if (sumToward > 0.08) {
        wB = clamp(aTowardB / sumToward, 0.12, 0.88);
      } else if (A.loco.cmd.mode !== 'none' && B.loco.cmd.mode === 'none') {
        wB = 0.88;
      } else if (B.loco.cmd.mode !== 'none' && A.loco.cmd.mode === 'none') {
        wB = 0.12;
      }
      const wA = 1 - wB;

      // Pisahkan posisi horizontal sambil mematuhi dinding agar tidak terdorong menembus tembok!
      const sep = bestPen * 0.85;
      if (wA > 0.01) {
        let nxA = A.loco.x - hitNx * sep * wA;
        let nzA = A.loco.z - hitNz * sep * wA;
        if (terrain.solids.length) {
          const c = terrain.collideCircle(nxA, nzA, BODY_R, _colTmp, A.loco.groundS.value);
          nxA = c.x;
          nzA = c.z;
        }
        const ecA = terrain.collideElevatedBoxes(nxA, nzA, BODY_R, A.loco.groundS.value, GAIT.maxClimb, _colTmp);
        A.loco.x = ecA.x;
        A.loco.z = ecA.z;
      }
      if (wB > 0.01) {
        let nxB = B.loco.x + hitNx * sep * wB;
        let nzB = B.loco.z + hitNz * sep * wB;
        if (terrain.solids.length) {
          const c = terrain.collideCircle(nxB, nzB, BODY_R, _colTmp, B.loco.groundS.value);
          nxB = c.x;
          nzB = c.z;
        }
        const ecB = terrain.collideElevatedBoxes(nxB, nzB, BODY_R, B.loco.groundS.value, GAIT.maxClimb, _colTmp);
        B.loco.x = ecB.x;
        B.loco.z = ecB.z;
      }

      // Picu langkah kaki prosedural (`applyBodyPush`) ke arah berlawanan bagi karakter pasif!
      const pushSpeed = clamp(Math.max(closing * 1.12, 0.95 + bestPen * 5.0), 0.9, 2.5);
      if (wB >= 0.3 && B.actions.state === 'grounded') {
        if (B.yieldTimer !== undefined) {
          B.yieldTimer = 0.45;
          B.loco.stopCommand();
        }
        B.loco.applyBodyPush(hitNx * pushSpeed * Math.min(1, wB * 1.25), hitNz * pushSpeed * Math.min(1, wB * 1.25));
      }
      if (wA >= 0.3 && A.actions.state === 'grounded') {
        if (A.yieldTimer !== undefined) {
          A.yieldTimer = 0.45;
          A.loco.stopCommand();
        }
        A.loco.applyBodyPush(-hitNx * pushSpeed * Math.min(1, wA * 1.25), -hitNz * pushSpeed * Math.min(1, wA * 1.25));
      }
    }
  }
}
