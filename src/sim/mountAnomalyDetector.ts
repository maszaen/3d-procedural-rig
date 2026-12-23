/**
 * mountAnomalyDetector.ts — Detektor & Logger Anomali Biomekanis Real-Time untuk SEMUA Animasi Naik–Turun Kuda!
 *
 * Mendeteksi secara eksak di setiap tick simulasi (`120Hz`):
 *   1. `GROUND_CLIP`    — Bagian tubuh (ankle, toe, heel, knee, hand, elbow, pelvis, head) & kuku kuda MENEMBUS TANAH!
 *   2. `HORSE_CLIP`     — Bagian tubuh manusia (paha, lutut, betis, ankle, sepatu, siku, tangan, dada, kepala) MENEMBUS badan/pelana/croup/leher kuda!
 *   3. `LIMB_CROSS`     — Bagian tubuh sendiri SALING MENYILANG / MENEMBUS (kaki kiri↔kanan, lengan kiri↔kanan, lengan↔badan, lutut/kaki/tangan↔kepala)!
 *   4. `JOINT_ROM`      — Sendi SALAH PUTARAN atau MELEBIHI BATAS MAKSIMAL GERAKAN ANATOMIS (lutut terbalik/hyperext, paha ke dagu / scorpion kick / split ekstrem, sepatu terputar ke belakang / mencuat ke langit, siku/bahu/leher melintir)!
 *   5. `JOINT_SNAP`     — Ayunan sendi TERLALU CEPAT / WHIP-SNAP / TELEPORT / FLIP arah lutut mendadak!
 *   6. `BONE_STRETCH`   — Panjang tulang melar / menyusut melanggar panjang segmen anatomis `DIM`!
 *
 * Seluruh anomali langsung:
 *   • Muncul real-time di HUD layar (`MountAnomalyOverlay`), DAN
 *   • Tersimpan otomatis ke file disk `logs/mount_anomalies.log` melalui endpoint Vite `/__rigmo_anomaly_log`!
 */
import * as THREE from 'three';
import { DIM } from './dims';
import type { HorseLocomotion } from './horseLocomotion';
import type { HorseModel } from './horseModel';
import type { Terrain } from './terrain';
import type { WorldPose } from './worldPose';

const RAD2DEG = 180 / Math.PI;

export type AnomalyCategory =
  | 'GROUND_CLIP'
  | 'HORSE_CLIP'
  | 'LIMB_CROSS'
  | 'JOINT_ROM'
  | 'JOINT_SNAP'
  | 'BONE_STRETCH';

export type AnomalySeverity = 'CRITICAL' | 'WARN';

export interface MountAnomalyEntry {
  id: number;
  wallTime: string;
  simTimeSec: number;
  source: string; // e.g. 'M1 (mounting)' or 'Playtest (dismounting:front_slide)'
  phaseU: number; // 0..1 progress if known, else -1
  category: AnomalyCategory;
  severity: AnomalySeverity;
  code: string;
  joint: string;
  measured: string;
  limit: string;
  message: string;
}

export interface AnomalySummaryCounts {
  total: number;
  critical: number;
  warn: number;
  byCategory: Record<AnomalyCategory, number>;
}

/** Jarak terpendek 3D antara segmen garis AB dan segmen garis CD (untuk deteksi kaki/lengan saling menyilang/menembus!). */
function segmentDistance3D(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3
): number {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z;
  const wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z;

  const aa = ux * ux + uy * uy + uz * uz;
  const ab = ux * vx + uy * vy + uz * vz;
  const bb = vx * vx + vy * vy + vz * vz;
  const aw = ux * wx + uy * wy + uz * wz;
  const bw = vx * wx + vy * wy + vz * wz;
  const denom = aa * bb - ab * ab;

  let sN: number, sD = denom;
  let tN: number, tD = denom;

  if (denom < 1e-8) {
    sN = 0;
    sD = 1;
    tN = bw;
    tD = bb;
  } else {
    sN = ab * bw - bb * aw;
    tN = aa * bw - ab * aw;
    if (sN < 0) {
      sN = 0;
      tN = bw;
      tD = bb;
    } else if (sN > sD) {
      sN = sD;
      tN = bw + ab;
      tD = bb;
    }
  }

  if (tN < 0) {
    tN = 0;
    if (-aw < 0) sN = 0;
    else if (-aw > aa) sN = sD;
    else {
      sN = -aw;
      sD = aa;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-aw + ab < 0) sN = 0;
    else if (-aw + ab > aa) sN = sD;
    else {
      sN = -aw + ab;
      sD = aa;
    }
  }

  const sc = Math.abs(sN) < 1e-8 ? 0 : sN / sD;
  const tc = Math.abs(tN) < 1e-8 ? 0 : tN / tD;
  const dx = wx + sc * ux - tc * vx;
  const dy = wy + sc * uy - tc * vy;
  const dz = wz + sc * uz - tc * vz;
  return Math.hypot(dx, dy, dz);
}

/** Jarak titik P ke segmen AB (untuk cek lengan menembus sumbu torso). */
function pointToSegmentDist3D(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const apx = p.x - a.x, apy = p.y - a.y, apz = p.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq)) : 0;
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t), p.z - (a.z + abz * t));
}

function jointAngleDeg(a: THREE.Vector3, mid: THREE.Vector3, b: THREE.Vector3): number {
  const v1x = a.x - mid.x, v1y = a.y - mid.y, v1z = a.z - mid.z;
  const v2x = b.x - mid.x, v2y = b.y - mid.y, v2z = b.z - mid.z;
  const l1 = Math.hypot(v1x, v1y, v1z);
  const l2 = Math.hypot(v2x, v2y, v2z);
  if (l1 < 1e-6 || l2 < 1e-6) return 180;
  const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (l1 * l2)));
  return Math.acos(dot) * RAD2DEG;
}

function formatLine(e: MountAnomalyEntry): string {
  const uStr = e.phaseU >= 0 ? `u=${(e.phaseU * 100).toFixed(0).padStart(3, ' ')}%` : 'u= ---';
  return `[${e.wallTime}] [${e.severity.padEnd(8, ' ')}] [${e.category.padEnd(12, ' ')}] ${e.source} @ t=${e.simTimeSec.toFixed(3)}s (${uStr}) | ${e.joint} | ${e.code} | ${e.measured} (limit ${e.limit}) · ${e.message}`;
}

export class MountAnomalyStore {
  entries: MountAnomalyEntry[] = [];
  /** Default OFF (audit 120Hz berat). Dinyalakan manual lewat toggle di overlay; pilihan disimpan di localStorage. */
  enabled = (() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem('rigmo.mountAnomaly.enabled') === '1';
    } catch {
      return false;
    }
  })();

  setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem('rigmo.mountAnomaly.enabled', on ? '1' : '0');
    } catch {
      // abaikan
    }
    this.notify();
  }
  fileSyncEnabled = true;
  fileSyncStatus: 'idle' | 'synced' | 'error' = 'idle';
  lastLogFilePath = 'logs/mount_anomalies.log';

  private nextId = 1;
  private cooldownMap = new Map<string, { simTime: number; worstMetric: number }>();
  private pendingFileLines: string[] = [];
  private flushTimer: number | null = null;
  private listeners = new Set<() => void>();
  private rev = 0;

  // Scratch vectors (zero GC per 120Hz tick!)
  private invTorsoQ = new THREE.Quaternion();
  private relHeadQ = new THREE.Quaternion();
  private tmpEuler = new THREE.Euler();
  private tmpV1 = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();
  private tmpV4 = new THREE.Vector3();
  private tmpMid = new THREE.Vector3();
  private tmpPrevPole = new THREE.Vector3();
  private tmpCurPole = new THREE.Vector3();
  private tmpTorsoTop = new THREE.Vector3();
  private tmpTorsoBot = new THREE.Vector3();

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getRevision(): number {
    return this.rev;
  }

  private notify() {
    this.rev++;
    this.listeners.forEach((fn) => fn());
  }

  getSummary(): AnomalySummaryCounts {
    const byCategory: Record<AnomalyCategory, number> = {
      GROUND_CLIP: 0,
      HORSE_CLIP: 0,
      LIMB_CROSS: 0,
      JOINT_ROM: 0,
      JOINT_SNAP: 0,
      BONE_STRETCH: 0,
    };
    let critical = 0;
    let warn = 0;
    for (const e of this.entries) {
      if (e.severity === 'CRITICAL') critical++;
      else warn++;
      byCategory[e.category]++;
    }
    return { total: this.entries.length, critical, warn, byCategory };
  }

  resetCooldowns() {
    this.cooldownMap.clear();
  }

  clear(alsoClearDiskFile = true) {
    this.entries = [];
    this.cooldownMap.clear();
    this.pendingFileLines = [];
    if (alsoClearDiskFile && typeof fetch === 'function') {
      fetch('/__rigmo_anomaly_log', { method: 'DELETE' }).catch(() => {});
    }
    this.notify();
  }

  exportText(): string {
    const header = [
      `# RIGMO MAX · MOUNT / DISMOUNT BIOMECHANICAL ANOMALY LOG`,
      `# Generated: ${new Date().toISOString()}`,
      `# Total Anomalies: ${this.entries.length}`,
      `# ==============================================================================`,
    ];
    return [...header, ...this.entries.map(formatLine)].join('\n') + '\n';
  }

  private scheduleDiskFlush() {
    if (!this.fileSyncEnabled || typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (this.flushTimer !== null) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      this.flushDiskNow();
    }, 200);
  }

  flushDiskNow() {
    if (!this.fileSyncEnabled || this.pendingFileLines.length === 0 || typeof fetch !== 'function') return;
    const payload = this.pendingFileLines.join('\n') + '\n';
    this.pendingFileLines = [];
    fetch('/__rigmo_anomaly_log', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: payload,
    })
      .then((res) => {
        if (res.ok) {
          this.fileSyncStatus = 'synced';
        } else {
          this.fileSyncStatus = 'error';
        }
        this.notify();
      })
      .catch(() => {
        this.fileSyncStatus = 'error';
        this.notify();
      });
  }

  private record(
    simTimeSec: number,
    source: string,
    phaseU: number,
    category: AnomalyCategory,
    severity: AnomalySeverity,
    code: string,
    joint: string,
    metric: number,
    measured: string,
    limit: string,
    message: string
  ) {
    const key = `${source}|${code}|${joint}`;
    const prev = this.cooldownMap.get(key);
    // Catat langsung jika pertama kali, cooldown >= 0.08s lewat, waktu simulasi mundur (seek/restart), ATAU keparahan naik >25%!
    if (
      prev &&
      simTimeSec >= prev.simTime &&
      simTimeSec - prev.simTime < 0.08 &&
      metric <= prev.worstMetric * 1.25
    ) {
      return;
    }
    this.cooldownMap.set(key, { simTime: simTimeSec, worstMetric: Math.max(metric, prev?.worstMetric ?? 0) });

    const now = new Date();
    const wallTime =
      String(now.getHours()).padStart(2, '0') +
      ':' +
      String(now.getMinutes()).padStart(2, '0') +
      ':' +
      String(now.getSeconds()).padStart(2, '0') +
      '.' +
      String(now.getMilliseconds()).padStart(3, '0');

    const entry: MountAnomalyEntry = {
      id: this.nextId++,
      wallTime,
      simTimeSec,
      source,
      phaseU,
      category,
      severity,
      code,
      joint,
      measured,
      limit,
      message,
    };

    this.entries.push(entry);
    if (this.entries.length > 600) {
      this.entries.splice(0, this.entries.length - 600);
    }
    this.pendingFileLines.push(formatLine(entry));
    this.scheduleDiskFlush();
    this.notify();
  }

  /**
   * AUDIT PENUH 1 TICK (120Hz) untuk setiap animasi naik–turun kuda!
   * Mengecek seluruh 6 kelas anomali (Nembus Tanah, Nembus Kuda, Tubuh Nyilang, ROM Sendi, Whip-Snap, Bone Stretch).
   */
  inspectMountFrame(params: {
    dt: number;
    simTimeSec: number;
    source: string;
    phaseU: number;
    prevPose: WorldPose;
    curPose: WorldPose;
    horseLoco: HorseLocomotion;
    horseModel: HorseModel;
    terrain: Terrain;
  }) {
    if (!this.enabled) return;
    const { dt, simTimeSec, source, phaseU, prevPose, curPose, horseLoco, horseModel, terrain } = params;
    const safeDt = Math.max(dt, 1e-4);

    const hvx = horseLoco.vx;
    const hvz = horseLoco.vz;

    this.invTorsoQ.copy(curPose.torsoQ).invert();
    const torsoUp = this.tmpV4.set(0, 1, 0).applyQuaternion(curPose.torsoQ);
    this.tmpTorsoBot.copy(curPose.pelvis).addScaledVector(torsoUp, 0.04);
    this.tmpTorsoTop.copy(curPose.pelvis).addScaledVector(torsoUp, DIM.torsoLen - 0.04);

    /* ═══════════════════ 1. DETEKSI NEMBUS TANAH (`GROUND_CLIP`) ═══════════════════ */
    const checkGroundPt = (pt: THREE.Vector3, joint: string, minClearance: number, critDepth = 0.03) => {
      const gY = terrain.heightAt(pt.x, pt.z, curPose.groundY);
      const pen = gY + minClearance - pt.y;
      if (pen > 0.012) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'GROUND_CLIP',
          pen >= critDepth ? 'CRITICAL' : 'WARN',
          'PENETRATE_GROUND',
          joint,
          pen,
          `-${(pen * 100).toFixed(1)}cm di bawah tanah`,
          `>= ${(minClearance * 100).toFixed(1)}cm`,
          `${joint} menembus permukaan tanah sedalam ${(pen * 100).toFixed(1)} cm`
        );
      }
    };

    checkGroundPt(curPose.ankle[0], 'ANKLE_L', DIM.ankleH - 0.008, 0.025);
    checkGroundPt(curPose.ankle[1], 'ANKLE_R', DIM.ankleH - 0.008, 0.025);
    checkGroundPt(curPose.toe[0], 'TOE_L', 0.010, 0.025);
    checkGroundPt(curPose.toe[1], 'TOE_R', 0.010, 0.025);
    checkGroundPt(curPose.heel[0], 'HEEL_L', 0.010, 0.025);
    checkGroundPt(curPose.heel[1], 'HEEL_R', 0.010, 0.025);
    checkGroundPt(curPose.knee[0], 'KNEE_L', 0.032, 0.035);
    checkGroundPt(curPose.knee[1], 'KNEE_R', 0.032, 0.035);
    checkGroundPt(curPose.hand[0], 'HAND_L', DIM.handR * 0.85, 0.035);
    checkGroundPt(curPose.hand[1], 'HAND_R', DIM.handR * 0.85, 0.035);
    checkGroundPt(curPose.elbow[0], 'ELBOW_L', DIM.limbR, 0.035);
    checkGroundPt(curPose.elbow[1], 'ELBOW_R', DIM.limbR, 0.035);
    checkGroundPt(curPose.pelvis, 'PELVIS', 0.14, 0.04);
    checkGroundPt(curPose.headC, 'HEAD', DIM.headR, 0.04);

    // Cek kuku kuda menembus tanah juga!
    const hooves = horseLoco.curSnap.hooves;
    for (let h = 0; h < 4; h++) {
      const hv = hooves[h];
      const gY = terrain.heightAt(hv.x, hv.z, horseLoco.groundY);
      const pen = gY - hv.y;
      if (pen > 0.016) {
        const hName = ['HOOF_FL', 'HOOF_FR', 'HOOF_HL', 'HOOF_HR'][h];
        this.record(
          simTimeSec,
          source,
          phaseU,
          'GROUND_CLIP',
          pen >= 0.035 ? 'CRITICAL' : 'WARN',
          'HORSE_HOOF_GROUND',
          hName,
          pen,
          `-${(pen * 100).toFixed(1)}cm`,
          '>= 0cm',
          `Kuku kuda ${hName} menembus tanah ${(pen * 100).toFixed(1)} cm`
        );
      }
    }

    /* ═══════════════════ 2. DETEKSI NEMBUS BADAN/PELANA/LEHER KUDA (`HORSE_CLIP`) ═══════════════════ */
    const checkHorsePt = (pt: THREE.Vector3, joint: string, probeR: number, minReport = 0.018) => {
      const res = horseModel.measureHorsePenetration(pt, probeR);
      if (res.depthM > minReport) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'HORSE_CLIP',
          res.depthM >= 0.042 ? 'CRITICAL' : 'WARN',
          `CLIP_HORSE_${res.part.toUpperCase()}`,
          joint,
          res.depthM,
          `tembus ${(res.depthM * 100).toFixed(1)}cm (${res.part})`,
          '< 1.8cm',
          `${joint} menembus ${res.part} kuda sedalam ${(res.depthM * 100).toFixed(1)} cm`
        );
      }
    };

    for (let i = 0; i < 2; i++) {
      const tag = i === 0 ? 'L' : 'R';
      checkHorsePt(curPose.knee[i], `KNEE_${tag}`, 0.026, 0.018);
      checkHorsePt(curPose.ankle[i], `ANKLE_${tag}`, 0.024, 0.018);
      checkHorsePt(curPose.toe[i], `TOE_${tag}`, 0.020, 0.020);
      this.tmpMid.lerpVectors(curPose.hip[i], curPose.knee[i], 0.52);
      checkHorsePt(this.tmpMid, `THIGH_${tag}`, 0.024, 0.022);
      this.tmpMid.lerpVectors(curPose.knee[i], curPose.ankle[i], 0.50);
      checkHorsePt(this.tmpMid, `SHIN_${tag}`, 0.022, 0.018);
      checkHorsePt(curPose.elbow[i], `ELBOW_${tag}`, 0.022, 0.022);
      checkHorsePt(curPose.hand[i], `HAND_${tag}`, 0.020, 0.028);
    }
    checkHorsePt(this.tmpTorsoTop, 'CHEST', 0.075, 0.032);
    checkHorsePt(curPose.headC, 'HEAD', DIM.headR * 0.72, 0.025);

    /* ═══════════════════ 3. DETEKSI BAGIAN TUBUH SENDIRI NYILANG / NEMBUS (`LIMB_CROSS`) ═══════════════════ */
    const dThighs = segmentDistance3D(curPose.hip[0], curPose.knee[0], curPose.hip[1], curPose.knee[1]);
    if (dThighs < 0.056) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'LIMB_CROSS',
        dThighs < 0.035 ? 'CRITICAL' : 'WARN',
        'THIGHS_CROSSED',
        'THIGH_L↔R',
        0.06 - dThighs,
        `jarak ${(dThighs * 100).toFixed(1)}cm`,
        '>= 5.6cm',
        `Paha kiri & kanan saling menyilang/menembus (jarak ${(dThighs * 100).toFixed(1)} cm)`
      );
    }

    const dShins = segmentDistance3D(curPose.knee[0], curPose.ankle[0], curPose.knee[1], curPose.ankle[1]);
    if (dShins < 0.052) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'LIMB_CROSS',
        dShins < 0.032 ? 'CRITICAL' : 'WARN',
        'SHINS_CROSSED',
        'SHIN_L↔R',
        0.055 - dShins,
        `jarak ${(dShins * 100).toFixed(1)}cm`,
        '>= 5.2cm',
        `Betis kiri & kanan saling menyilang/menembus (jarak ${(dShins * 100).toFixed(1)} cm)`
      );
    }

    const dCrossLR = Math.min(
      segmentDistance3D(curPose.hip[0], curPose.knee[0], curPose.knee[1], curPose.ankle[1]),
      segmentDistance3D(curPose.hip[1], curPose.knee[1], curPose.knee[0], curPose.ankle[0])
    );
    if (dCrossLR < 0.048) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'LIMB_CROSS',
        'CRITICAL',
        'LEGS_SCISSOR_CLIP',
        'LEG_L↔R',
        0.052 - dCrossLR,
        `jarak ${(dCrossLR * 100).toFixed(1)}cm`,
        '>= 4.8cm',
        `Paha & betis berlawanan saling menembus/nyilang (${(dCrossLR * 100).toFixed(1)} cm)`
      );
    }

    const dForearms = segmentDistance3D(curPose.elbow[0], curPose.hand[0], curPose.elbow[1], curPose.hand[1]);
    if (dForearms < 0.044) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'LIMB_CROSS',
        'WARN',
        'ARMS_CROSSED',
        'ARM_L↔R',
        0.048 - dForearms,
        `jarak ${(dForearms * 100).toFixed(1)}cm`,
        '>= 4.4cm',
        `Lengan kiri & kanan saling menyilang/bertabrakan (${(dForearms * 100).toFixed(1)} cm)`
      );
    }

    // Cek lengan menembus badan sendiri & lutut/kaki menendang kepala sendiri!
    for (let i = 0; i < 2; i++) {
      const tag = i === 0 ? 'L' : 'R';
      const armTorsoDist = segmentDistance3D(curPose.elbow[i], curPose.hand[i], this.tmpTorsoBot, this.tmpTorsoTop);
      if (armTorsoDist < 0.092) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'LIMB_CROSS',
          armTorsoDist < 0.062 ? 'CRITICAL' : 'WARN',
          'FOREARM_CLIP_TORSO',
          `FOREARM_${tag}`,
          0.10 - armTorsoDist,
          `jarak ${(armTorsoDist * 100).toFixed(1)}cm`,
          '>= 9.2cm',
          `Lengan bawah ${tag} menembus badan sendiri (${(armTorsoDist * 100).toFixed(1)} cm dari sumbu torso)`
        );
      }

      const kneeHeadDist = curPose.knee[i].distanceTo(curPose.headC);
      if (kneeHeadDist < DIM.headR + 0.055) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'LIMB_CROSS',
          'CRITICAL',
          'KNEE_HIT_HEAD',
          `KNEE_${tag}`,
          DIM.headR + 0.06 - kneeHeadDist,
          `jarak ${(kneeHeadDist * 100).toFixed(1)}cm`,
          `>= ${((DIM.headR + 0.055) * 100).toFixed(1)}cm`,
          `Lutut ${tag} terlalu dekat / menendang dagu & kepala sendiri!`
        );
      }

      const shinTorsoDist = pointToSegmentDist3D(curPose.ankle[i], this.tmpTorsoBot, this.tmpTorsoTop);
      if (shinTorsoDist < 0.12) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'LIMB_CROSS',
          'CRITICAL',
          'ANKLE_CLIP_TORSO',
          `ANKLE_${tag}`,
          0.13 - shinTorsoDist,
          `jarak ${(shinTorsoDist * 100).toFixed(1)}cm`,
          '>= 12cm',
          `Pergelangan kaki ${tag} menembus badan sendiri!`
        );
      }
    }

    /* ═══════════════════ 4. DETEKSI ROM & ARAH PUTARAN SENDI (`JOINT_ROM`) ═══════════════════ */
    for (let i = 0; i < 2; i++) {
      const tag = i === 0 ? 'L' : 'R';
      const sideSign = i === 0 ? 1 : -1;

      // 4A. Sudut Lutut (`hip -> knee -> ankle`): batas fisiologis 28°..179.5°
      const kneeAng = jointAngleDeg(curPose.hip[i], curPose.knee[i], curPose.ankle[i]);
      if (kneeAng < 28) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'CRITICAL',
          'KNEE_OVERFLEX',
          `KNEE_${tag}`,
          28 - kneeAng,
          `${kneeAng.toFixed(1)}°`,
          '>= 28°',
          `Lutut ${tag} terlipat ekstrem melampaui batas anatomis (${kneeAng.toFixed(1)}°)`
        );
      }

      // 4B. Cek Paha di Ruang Lokal Torso (Flexion ke dada, Extension ke belakang/scorpion kick, Abduction/split, & Cross midline!)
      this.tmpV1.subVectors(curPose.knee[i], curPose.hip[i]).normalize().applyQuaternion(this.invTorsoQ);
      // Di ruang torso: +Y = atas, +Z = depan, +X = kiri (`sideSign = +1`), -X = kanan (`sideSign = -1`)
      const fwdFlexDeg = Math.atan2(this.tmpV1.z, -this.tmpV1.y) * RAD2DEG; // 0° = lurus bawah, +90° = depan, >135° = ke dagu, <-35° = belakang!
      // Diukur keluar dari bidang tekukan paha, supaya lutut yang terangkat tinggi tidak terbaca sebagai membuka ke samping.
      const latAbductDeg = Math.atan2(this.tmpV1.x * sideSign, Math.hypot(this.tmpV1.y, this.tmpV1.z)) * RAD2DEG;

      if (fwdFlexDeg > 130) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          fwdFlexDeg > 142 ? 'CRITICAL' : 'WARN',
          'HIP_OVER_FLEXION',
          `HIP_${tag}`,
          fwdFlexDeg - 130,
          `+${fwdFlexDeg.toFixed(1)}°`,
          '<= 130°',
          `Pinggul ${tag} terangkat ekstrem ke arah dada/dagu (+${fwdFlexDeg.toFixed(1)}°)`
        );
      } else if (fwdFlexDeg < -42) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          fwdFlexDeg < -58 ? 'CRITICAL' : 'WARN',
          'HIP_HYPER_EXTENSION',
          `HIP_${tag}`,
          -42 - fwdFlexDeg,
          `${fwdFlexDeg.toFixed(1)}°`,
          '>= -42°',
          `Pinggul ${tag} mencuat ke belakang melampaui batas (scorpion kick ${fwdFlexDeg.toFixed(1)}°)`
        );
      }

      if (latAbductDeg > 88) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          latAbductDeg > 105 ? 'CRITICAL' : 'WARN',
          'HIP_OVER_ABDUCTION',
          `HIP_${tag}`,
          latAbductDeg - 88,
          `${latAbductDeg.toFixed(1)}°`,
          '<= 88°',
          `Paha ${tag} membuka menyamping terlalu ekstrem (${latAbductDeg.toFixed(1)}°)`
        );
      } else if (latAbductDeg < -34) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'CRITICAL',
          'HIP_CROSS_MIDLINE',
          `HIP_${tag}`,
          -34 - latAbductDeg,
          `${latAbductDeg.toFixed(1)}°`,
          '>= -34°',
          `Paha ${tag} menyilang ekstrem melewati garis tengah tubuh (${latAbductDeg.toFixed(1)}°)`
        );
      }

      // 4C. Cek Arah Tekuk Lutut Terbalik (Bird/Flamingo Knee: tonjolan lutut menghadap KE BELAKANG `-Z` lokal torso saat kaki tidak sedang membuka samping!)
      this.tmpMid.addVectors(curPose.hip[i], curPose.ankle[i]).multiplyScalar(0.5);
      this.tmpV2.subVectors(curPose.knee[i], this.tmpMid);
      const kneeBulge = this.tmpV2.length();
      if (kneeBulge > 0.045) {
        this.tmpV2.multiplyScalar(1 / kneeBulge).applyQuaternion(this.invTorsoQ);
        // Lutut manusia TIDAK PERNAH menekuk ke belakang-dalam (`z < -0.58` & tidak membuka ke luar samping!)
        if (this.tmpV2.z < -0.55 && this.tmpV2.x * sideSign < 0.45) {
          this.record(
            simTimeSec,
            source,
            phaseU,
            'JOINT_ROM',
            'CRITICAL',
            'KNEE_INVERTED_BEND',
            `KNEE_${tag}`,
            -this.tmpV2.z,
            `bulgeZ=${this.tmpV2.z.toFixed(2)}`,
            '> -0.55',
            `Lutut ${tag} menekuk TERBALIK ke arah belakang seperti kaki burung!`
          );
        }
      }

      // 4D. Cek Putaran Sepatu / Pergelangan Kaki (`FOOT_BACKWARD` / `ANKLE_ROM` / `TOE_SKYWARD`)
      const ankleAng = jointAngleDeg(curPose.knee[i], curPose.ankle[i], curPose.toe[i]);
      if (ankleAng < 54 || ankleAng > 158) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'CRITICAL',
          'ANKLE_ROM_EXCEEDED',
          `ANKLE_${tag}`,
          ankleAng < 54 ? 54 - ankleAng : ankleAng - 158,
          `${ankleAng.toFixed(1)}°`,
          '54°..158°',
          `Pergelangan kaki ${tag} menekuk di luar batas anatomis (${ankleAng.toFixed(1)}°)`
        );
      }

      this.tmpV1.subVectors(curPose.toe[i], curPose.ankle[i]).normalize(); // footDir
      if (this.tmpV1.y > 0.36) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'WARN',
          'TOE_POINTING_UP',
          `FOOT_${tag}`,
          this.tmpV1.y,
          `dirY=+${this.tmpV1.y.toFixed(2)}`,
          '<= 0.36',
          `Ujung sepatu ${tag} mencuat tidak alami ke atas langit (dirY=+${this.tmpV1.y.toFixed(2)})`
        );
      }

      if (kneeBulge > 0.05) {
        // Bandingkan arah sepatu vs tonjolan depan tempurung lutut (tegak lurus betis): > 52° = sepatu terpelintir terbalik!
        this.tmpV2.subVectors(curPose.ankle[i], curPose.knee[i]).normalize(); // shinDown
        this.tmpV3.subVectors(curPose.knee[i], this.tmpMid).normalize();
        this.tmpV3.addScaledVector(this.tmpV2, -this.tmpV3.dot(this.tmpV2));
        this.tmpV1.addScaledVector(this.tmpV2, -this.tmpV1.dot(this.tmpV2));
        if (this.tmpV3.lengthSq() > 1e-4 && this.tmpV1.lengthSq() > 1e-4) {
          this.tmpV3.normalize();
          this.tmpV1.normalize();
          const footTwistDeg = Math.acos(Math.max(-1, Math.min(1, this.tmpV1.dot(this.tmpV3)))) * RAD2DEG;
          if (footTwistDeg > 55) {
            this.record(
              simTimeSec,
              source,
              phaseU,
              'JOINT_ROM',
              footTwistDeg > 85 ? 'CRITICAL' : 'WARN',
              'FOOT_TWISTED_BACKWARD',
              `FOOT_${tag}`,
              footTwistDeg - 55,
              `twist ${footTwistDeg.toFixed(1)}°`,
              '<= 55°',
              `Telapak kaki ${tag} terpelintir ${footTwistDeg.toFixed(0)}° tidak searah tempurung lutut!`
            );
          }
        }
      }

      // 4E. Cek Siku (`ELBOW_ROM`) & Bahu (`SHOULDER_ROM`)
      const elbowAng = jointAngleDeg(curPose.shoulder[i], curPose.elbow[i], curPose.hand[i]);
      if (elbowAng < 24) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'CRITICAL',
          'ELBOW_OVERFLEX',
          `ELBOW_${tag}`,
          24 - elbowAng,
          `${elbowAng.toFixed(1)}°`,
          '>= 24°',
          `Siku ${tag} terlipat ekstrem (${elbowAng.toFixed(1)}°)`
        );
      }

      this.tmpV1.subVectors(curPose.elbow[i], curPose.shoulder[i]).normalize().applyQuaternion(this.invTorsoQ);
      if (this.tmpV1.z < -0.78 && this.tmpV1.x * sideSign < -0.18) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_ROM',
          'CRITICAL',
          'SHOULDER_DISLOCATED_BACK',
          `SHOULDER_${tag}`,
          -this.tmpV1.z,
          `localZ=${this.tmpV1.z.toFixed(2)}`,
          '> -0.78',
          `Bahu ${tag} terpuntir ekstrem ke belakang punggung!`
        );
      }
    }

    // 4F. Cek Putaran Leher/Kepala (`NECK_ROM`)
    this.relHeadQ.copy(this.invTorsoQ).multiply(curPose.headQ);
    this.tmpEuler.setFromQuaternion(this.relHeadQ, 'YXZ');
    const neckPitchDeg = this.tmpEuler.x * RAD2DEG;
    const neckYawDeg = this.tmpEuler.y * RAD2DEG;
    const neckRollDeg = this.tmpEuler.z * RAD2DEG;
    if (Math.abs(neckYawDeg) > 82 || Math.abs(neckPitchDeg) > 68 || Math.abs(neckRollDeg) > 48) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'JOINT_ROM',
        'CRITICAL',
        'NECK_TWIST_EXCEEDED',
        'HEAD/NECK',
        Math.max(Math.abs(neckYawDeg) - 82, Math.abs(neckPitchDeg) - 68, Math.abs(neckRollDeg) - 48),
        `yaw=${neckYawDeg.toFixed(0)}° pitch=${neckPitchDeg.toFixed(0)}° roll=${neckRollDeg.toFixed(0)}°`,
        '|yaw|<=82° |pitch|<=68°',
        `Putaran leher/kepala melampaui batas manusiawi!`
      );
    }

    /* ═══════════════════ 5. DETEKSI AYUNAN TERLALU CEPAT / WHIP-SNAP / POLE FLIP (`JOINT_SNAP`) ═══════════════════ */
    const checkRelSpeed = (
      prevPt: THREE.Vector3,
      curPt: THREE.Vector3,
      joint: string,
      warnSpd: number,
      critSpd: number
    ) => {
      const vx = (curPt.x - prevPt.x) / safeDt - hvx;
      const vy = (curPt.y - prevPt.y) / safeDt;
      const vz = (curPt.z - prevPt.z) / safeDt - hvz;
      const spd = Math.hypot(vx, vy, vz);
      if (spd > warnSpd) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_SNAP',
          spd >= critSpd ? 'CRITICAL' : 'WARN',
          'WHIP_SPEED_TOO_FAST',
          joint,
          spd,
          `${spd.toFixed(2)} m/s`,
          `<= ${warnSpd.toFixed(1)} m/s`,
          `Ayunan ${joint} TERLALU CEPAT / whip-snap (${spd.toFixed(2)} m/s relatif kuda!)`
        );
      }
    };

    checkRelSpeed(prevPose.ankle[0], curPose.ankle[0], 'ANKLE_L', 3.4, 4.8);
    checkRelSpeed(prevPose.ankle[1], curPose.ankle[1], 'ANKLE_R', 3.4, 4.8);
    checkRelSpeed(prevPose.knee[0], curPose.knee[0], 'KNEE_L', 3.3, 4.6);
    checkRelSpeed(prevPose.knee[1], curPose.knee[1], 'KNEE_R', 3.3, 4.6);
    checkRelSpeed(prevPose.hand[0], curPose.hand[0], 'HAND_L', 4.4, 6.2);
    checkRelSpeed(prevPose.hand[1], curPose.hand[1], 'HAND_R', 4.4, 6.2);
    checkRelSpeed(prevPose.pelvis, curPose.pelvis, 'PELVIS', 3.8, 5.2);

    // Deteksi Snap Sudut Lutut & Flip Arah Tempurung Lutut mendadak dalam 1 tick!
    for (let i = 0; i < 2; i++) {
      const tag = i === 0 ? 'L' : 'R';
      const prevK = jointAngleDeg(prevPose.hip[i], prevPose.knee[i], prevPose.ankle[i]);
      const curK = jointAngleDeg(curPose.hip[i], curPose.knee[i], curPose.ankle[i]);
      const kRate = Math.abs(curK - prevK) / safeDt;
      if (kRate > 520) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'JOINT_SNAP',
          kRate > 820 ? 'CRITICAL' : 'WARN',
          'KNEE_ANGULAR_SNAP',
          `KNEE_${tag}`,
          kRate,
          `${kRate.toFixed(0)}°/s`,
          '<= 520°/s',
          `Sudut lutut ${tag} berubah terlalu cepat/nyentak (${kRate.toFixed(0)}°/dtk!)`
        );
      }

      // Cek loncatan arah pole lutut (tanda khas knee flip bug!)
      this.tmpMid.addVectors(prevPose.hip[i], prevPose.ankle[i]).multiplyScalar(0.5);
      this.tmpPrevPole.subVectors(prevPose.knee[i], this.tmpMid);
      const prevLen = this.tmpPrevPole.length();
      this.tmpMid.addVectors(curPose.hip[i], curPose.ankle[i]).multiplyScalar(0.5);
      this.tmpCurPole.subVectors(curPose.knee[i], this.tmpMid);
      const curLen = this.tmpCurPole.length();
      if (prevLen > 0.06 && curLen > 0.06) {
        this.tmpPrevPole.multiplyScalar(1 / prevLen);
        this.tmpCurPole.multiplyScalar(1 / curLen);
        const poleJumpDeg = Math.acos(Math.max(-1, Math.min(1, this.tmpPrevPole.dot(this.tmpCurPole)))) * RAD2DEG;
        const poleRate = poleJumpDeg / safeDt;
        if (poleJumpDeg > 14 || poleRate > 680) {
          this.record(
            simTimeSec,
            source,
            phaseU,
            'JOINT_SNAP',
            poleJumpDeg > 26 || poleRate > 1100 ? 'CRITICAL' : 'WARN',
            'KNEE_POLE_FLIP',
            `KNEE_${tag}`,
            poleRate,
            `Δ${poleJumpDeg.toFixed(1)}° (${poleRate.toFixed(0)}°/s)`,
            '<= 680°/s',
            `Arah tempurung lutut ${tag} melompat/flip mendadak!`
          );
        }
      }
    }

    // Cek loncatan rotasi Torso
    const torsoDot = Math.min(1, Math.abs(prevPose.torsoQ.dot(curPose.torsoQ)));
    const torsoDeltaDeg = 2 * Math.acos(torsoDot) * RAD2DEG;
    const torsoRate = torsoDeltaDeg / safeDt;
    if (torsoRate > 440) {
      this.record(
        simTimeSec,
        source,
        phaseU,
        'JOINT_SNAP',
        torsoRate > 720 ? 'CRITICAL' : 'WARN',
        'TORSO_ROTATION_SNAP',
        'TORSO',
        torsoRate,
        `${torsoRate.toFixed(0)}°/s`,
        '<= 440°/s',
        `Rotasi badan terlalu cepat/nyentak (${torsoRate.toFixed(0)}°/dtk!)`
      );
    }

    /* ═══════════════════ 6. DETEKSI TULANG MELAR / PENYOK (`BONE_STRETCH`) ═══════════════════ */
    const checkBone = (a: THREE.Vector3, b: THREE.Vector3, expected: number, joint: string) => {
      const actual = a.distanceTo(b);
      const err = Math.abs(actual - expected);
      if (err > 0.015) {
        this.record(
          simTimeSec,
          source,
          phaseU,
          'BONE_STRETCH',
          err > 0.03 ? 'CRITICAL' : 'WARN',
          'BONE_LENGTH_DRIFT',
          joint,
          err,
          `${(actual * 100).toFixed(1)}cm (diff ${(err * 100).toFixed(1)}cm)`,
          `${(expected * 100).toFixed(1)}cm ±1.5cm`,
          `Panjang tulang ${joint} melar/menyusut ${(err * 100).toFixed(1)} cm dari anatomi asli!`
        );
      }
    };
    for (let i = 0; i < 2; i++) {
      const tag = i === 0 ? 'L' : 'R';
      checkBone(curPose.hip[i], curPose.knee[i], DIM.thigh, `THIGH_${tag}`);
      checkBone(curPose.knee[i], curPose.ankle[i], DIM.shin, `SHIN_${tag}`);
      checkBone(curPose.shoulder[i], curPose.elbow[i], DIM.upperArm, `UPPERARM_${tag}`);
      checkBone(curPose.elbow[i], curPose.hand[i], DIM.foreArm, `FOREARM_${tag}`);
    }
  }
}

export const mountAnomalyLog = new MountAnomalyStore();
