/**
 * animCheck.ts — Pemeriksa anomali pose hasil ANIMASI USER (terpisah dari `mountAnomalyDetector` playtest, yang
 * tidak disentuh). Kategori sama: GROUND_CLIP, HORSE_CLIP, JOINT_ROM, JOINT_SNAP, LIMB_CROSS.
 * Dipakai untuk menandai frame bermasalah di timeline (merah = kritis, oranye = peringatan).
 */
import * as THREE from 'three';
import { DIM } from '../../sim/dims';
import type { HorseModel } from '../../sim/horseModel';
import type { WorldPose } from '../../sim/worldPose';
import { bodyYawQuat } from './animRig';

export type AnimIssueCat = 'GROUND_CLIP' | 'HORSE_CLIP' | 'JOINT_ROM' | 'JOINT_SNAP' | 'LIMB_CROSS';
export interface AnimIssue {
  cat: AnimIssueCat;
  sev: 'CRITICAL' | 'WARN';
  joint: string;
  /** kontrol yang paling mungkin memperbaikinya */
  control: string;
  msg: string;
}

const _f = new THREE.Vector3();
const _m = new THREE.Vector3();
const _p = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _e = new THREE.Euler();
const DEG = 180 / Math.PI;

const ctlOf = (joint: string): string => {
  const side = joint.endsWith('_L') ? '_L' : joint.endsWith('_R') ? '_R' : '';
  if (/^(ANKLE|TOE|HEEL|KNEE|SHIN|THIGH)/.test(joint)) return 'foot' + side;
  if (/^(HAND|ELBOW)/.test(joint)) return 'hand' + side;
  if (joint === 'HEAD' || joint === 'NECK') return 'head';
  if (joint === 'CHEST') return 'chest';
  return 'hips';
};

function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
  // jarak segmen-segmen (sampling cukup untuk penanda timeline)
  let best = Infinity;
  for (let i = 0; i <= 6; i++) {
    _a.lerpVectors(a, b, i / 6);
    for (let j = 0; j <= 6; j++) best = Math.min(best, _a.distanceTo(_b.lerpVectors(c, d, j / 6)));
  }
  return best;
}

export interface CheckCtx {
  heightAt: (x: number, z: number, refY: number) => number;
  /** model kuda yang sedang ditunggangi, SUDAH diposekan sesuai frame ini (untuk HORSE_CLIP) */
  horse?: HorseModel | null;
}

export function checkHumanPose(cur: WorldPose, prev: WorldPose | null, ctx: CheckCtx): AnimIssue[] {
  const out: AnimIssue[] = [];
  const add = (cat: AnimIssueCat, sev: 'CRITICAL' | 'WARN', joint: string, msg: string) =>
    out.push({ cat, sev, joint, control: ctlOf(joint), msg });

  // 1) tembus tanah
  // Lantai = terrain. Pijakan pose (`groundY`, mis. dek jembatan/gerbong yang bukan terrain) hanya dipercaya bila badan
  // memang berdiri/jongkok di atasnya — pose film set kadang membawa groundY yang tidak diperbarui (penunggang, jatuh).
  const hipAbove = cur.pelvis.y - cur.groundY;
  const footOnPose = [cur.soleHeel[0], cur.soleToe[0], cur.soleHeel[1], cur.soleToe[1]].some((p) => Math.abs(p.y - cur.groundY) < 0.08);
  const trustPose = !ctx.horse && footOnPose && hipAbove > 0.45 && hipAbove < 1.15;
  const ground = (pt: THREE.Vector3, joint: string, clear: number, crit = 0.03) => {
    const terrainY = ctx.heightAt(pt.x, pt.z, cur.groundY);
    const gY = trustPose ? Math.max(terrainY, cur.groundY - 0.03) : terrainY;
    const pen = gY + clear - pt.y;
    if (pen > 0.012) add('GROUND_CLIP', pen >= crit ? 'CRITICAL' : 'WARN', joint, `${joint} tembus tanah ${(pen * 100).toFixed(1)} cm`);
  };
  for (let i = 0; i < 2; i++) {
    const t = i === 0 ? 'L' : 'R';
    ground(cur.ankle[i], `ANKLE_${t}`, DIM.ankleH - 0.008, 0.025);
    ground(cur.soleToe[i], `TOE_${t}`, 0.0, 0.025);
    ground(cur.soleHeel[i], `HEEL_${t}`, 0.0, 0.025);
    ground(cur.knee[i], `KNEE_${t}`, 0.032, 0.035);
    ground(cur.hand[i], `HAND_${t}`, DIM.handR * 0.85, 0.035);
  }
  ground(cur.pelvis, 'PELVIS', 0.14, 0.04);
  ground(cur.headC, 'HEAD', DIM.headR, 0.04);

  // 2) tembus kuda (hanya bila sedang menunggang)
  const h = ctx.horse;
  if (h) {
    const hp = (pt: THREE.Vector3, joint: string, r: number, min = 0.018) => {
      const res = h.measureHorsePenetration(pt, r);
      if (res.depthM > min)
        add('HORSE_CLIP', res.depthM >= 0.042 ? 'CRITICAL' : 'WARN', joint, `${joint} tembus ${res.part} kuda ${(res.depthM * 100).toFixed(1)} cm`);
    };
    for (let i = 0; i < 2; i++) {
      const t = i === 0 ? 'L' : 'R';
      hp(cur.knee[i], `KNEE_${t}`, 0.026);
      hp(cur.ankle[i], `ANKLE_${t}`, 0.024);
      hp(_m.lerpVectors(cur.hip[i], cur.knee[i], 0.52), `THIGH_${t}`, 0.024, 0.022);
      hp(_m.lerpVectors(cur.knee[i], cur.ankle[i], 0.5), `SHIN_${t}`, 0.022);
      hp(cur.elbow[i], `ELBOW_${t}`, 0.022, 0.022);
      hp(cur.hand[i], `HAND_${t}`, 0.02, 0.028);
    }
    hp(cur.headC, 'HEAD', DIM.headR * 0.72, 0.025);
  }

  // 3) ROM sendi
  bodyYawQuat(cur.torsoQ, _qy);
  _f.set(0, 0, 1).applyQuaternion(cur.torsoQ);
  for (let i = 0; i < 2; i++) {
    const t = i === 0 ? 'L' : 'R';
    // lutut: arah tekuk harus ke depan badan, dan tidak terlipat lebih dari 155°
    _m.addVectors(cur.hip[i], cur.ankle[i]).multiplyScalar(0.5);
    _p.subVectors(cur.knee[i], _m);
    const bend = _p.length();
    if (bend > 0.04 && _p.dot(_f) / bend < -0.35) add('JOINT_ROM', 'CRITICAL', `KNEE_${t}`, `Lutut ${t} tertekuk ke belakang`);
    _a.subVectors(cur.hip[i], cur.knee[i]).normalize();
    _b.subVectors(cur.ankle[i], cur.knee[i]).normalize();
    const kneeIn = Math.acos(Math.max(-1, Math.min(1, _a.dot(_b)))) * DEG;
    if (kneeIn < 22) add('JOINT_ROM', kneeIn < 14 ? 'CRITICAL' : 'WARN', `KNEE_${t}`, `Lutut ${t} terlipat ${(180 - kneeIn).toFixed(0)}° (batas 158°)`);
    _a.subVectors(cur.shoulder[i], cur.elbow[i]).normalize();
    _b.subVectors(cur.hand[i], cur.elbow[i]).normalize();
    const elbowIn = Math.acos(Math.max(-1, Math.min(1, _a.dot(_b)))) * DEG;
    if (elbowIn < 18) add('JOINT_ROM', elbowIn < 10 ? 'CRITICAL' : 'WARN', `ELBOW_${t}`, `Siku ${t} terlipat ${(180 - elbowIn).toFixed(0)}° (batas 162°)`);
  }
  // leher: kepala relatif dada
  _q.copy(cur.torsoQ).invert().multiply(cur.headQ);
  _e.setFromQuaternion(_q, 'YXZ');
  const yaw = Math.abs(_e.y * DEG);
  const pitch = _e.x * DEG;
  const roll = Math.abs(_e.z * DEG);
  if (yaw > 85) add('JOINT_ROM', yaw > 100 ? 'CRITICAL' : 'WARN', 'NECK', `Kepala menoleh ${yaw.toFixed(0)}° (batas 85°)`);
  if (pitch > 70 || pitch < -65) add('JOINT_ROM', Math.abs(pitch) > 85 ? 'CRITICAL' : 'WARN', 'NECK', `Kepala mendongak/menunduk ${pitch.toFixed(0)}°`);
  if (roll > 50) add('JOINT_ROM', roll > 65 ? 'CRITICAL' : 'WARN', 'NECK', `Kepala miring ${roll.toFixed(0)}° (batas 50°)`);

  // 4) nyilang: paha / betis kiri-kanan saling tembus
  if (segDist(cur.hip[0], cur.knee[0], cur.hip[1], cur.knee[1]) < 0.05) add('LIMB_CROSS', 'CRITICAL', 'THIGH_L', 'Paha kiri & kanan saling tembus');
  if (segDist(cur.knee[0], cur.ankle[0], cur.knee[1], cur.ankle[1]) < 0.045) add('LIMB_CROSS', 'CRITICAL', 'SHIN_L', 'Betis kiri & kanan saling tembus');

  // 5) snap antar frame (24 fps): lompatan sendi relatif pelvis, atau pelvis teleport
  if (prev) {
    const dp = cur.pelvis.distanceTo(prev.pelvis);
    if (dp > 0.8) add('JOINT_SNAP', 'CRITICAL', 'PELVIS', `Badan melompat ${(dp * 100).toFixed(0)} cm dalam 1 frame`);
    const rel = (c: THREE.Vector3, p: THREE.Vector3, joint: string, lim: number) => {
      _a.subVectors(c, cur.pelvis);
      _b.subVectors(p, prev.pelvis);
      const d = _a.distanceTo(_b);
      if (d > lim) add('JOINT_SNAP', d > lim * 1.6 ? 'CRITICAL' : 'WARN', joint, `${joint} melompat ${(d * 100).toFixed(0)} cm dalam 1 frame`);
    };
    for (let i = 0; i < 2; i++) {
      const t = i === 0 ? 'L' : 'R';
      rel(cur.hand[i], prev.hand[i], `HAND_${t}`, 0.3);
      rel(cur.ankle[i], prev.ankle[i], `ANKLE_${t}`, 0.3);
      rel(cur.knee[i], prev.knee[i], `KNEE_${t}`, 0.25);
    }
    rel(cur.headC, prev.headC, 'HEAD', 0.2);
  }
  return out;
}

/** Ringkas: isu terparah per frame (untuk warna tanda). */
export const worstSev = (a: AnimIssue[]) => (a.some((x) => x.sev === 'CRITICAL') ? 'CRITICAL' : a.length ? 'WARN' : null);
