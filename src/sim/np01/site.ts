/**
 * np01/site.ts — Satu sumber kebenaran untuk hierarki skala: ruang → pianis → kepala → otak → situs korteks → neuron.
 * Murni matematika (deterministik) — dipakai DUNIA (penempatan) dan KAMERA (s01Doc) sehingga titik yang dibidik
 * kamera selalu identik dengan posisi neuron sebenarnya, sampai skala mikrometer.
 */
import * as THREE from 'three';
import { buildPose } from '../vehicles/riderAnim';
import { createWorldPose } from '../worldPose';
import { CAST } from '../../studio/cast';

/** grand piano: asal = tengah depan papan tuts di lantai, menghadap +x dunia */
export const PIANO_POS = new THREE.Vector3(1.9, 0, -0.9);
export const PIANO_YAW = Math.PI / 2;
/** bangku (lokal piano) */
export const BENCH = { z: -0.57, seatY: 0.5 } as const;
export const PIANIST_LOOK = 'nw_civ_b';
export const PIANIST_SCALE = CAST.find((c) => c.id === PIANIST_LOOK)?.scale ?? 1;

/** otak di dalam headGroup (lokal kepala), satuan otak = mm */
export const BRAIN_OFFSET = new THREE.Vector3(0, 0.03, -0.01);
export const BRAIN_SCALE = 0.00185;

/** situs korteks: crown girus presentral (area tangan), hemisfer sisi kamera (−x lokal kepala) — mm lokal otak */
export const SITE_POS = new THREE.Vector3(-63.451, 26.16, 2.009);
export const SITE_N = new THREE.Vector3(-0.7905, 0.6116, 0.0332).normalize();
/** 1 unit mikro = 10 µm = 0.01 mm (lokal otak); pia mater kolom mikro di y = 64.4 unit */
export const MICRO_UNIT = 0.01;
export const MICRO_PIA_Y = 64.4;

/** jendela "tahan diam" torso & kepala pianis (detik film) — tangan tetap bermain */
export const FREEZE = { in0: 10.6, in1: 11.6, out0: 27.0, out1: 28.2 } as const;
const FROZEN = { yaw: 0, pitch: 0.16, head: 0.3 };

const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** pose torso/kepala pianis (dipakai pianist.ts DAN perhitungan kamera) */
export function pianistTorso(t: number) {
  const breathe = Math.sin(t * 1.3) * 0.004;
  const phrase = Math.sin((t / 6) * Math.PI * 2);
  const live = { yaw: 0.04 * Math.sin(t * 0.55), pitch: 0.16 + 0.03 * phrase + breathe, head: 0.3 + 0.05 * Math.sin(t * 0.9) };
  const w = sm(FREEZE.in0, FREEZE.in1, t) * (1 - sm(FREEZE.out0, FREEZE.out1, t));
  return {
    yaw: live.yaw + (FROZEN.yaw - live.yaw) * w,
    pitch: live.pitch + (FROZEN.pitch - live.pitch) * w,
    head: live.head + (FROZEN.head - live.head) * w,
  };
}

/** sampel buildPose untuk torso (tangan/kaki tidak memengaruhi kepala) */
export function pianistSample(t: number) {
  const tor = pianistTorso(t);
  return {
    pelvis: [0, BENCH.seatY + 0.062, BENCH.z + 0.02] as [number, number, number],
    yaw: tor.yaw,
    pitch: tor.pitch,
    head: tor.head,
    hands: [null, null] as [null, null],
    handW: [0, 0] as [number, number],
    feet: [[0.11, 0, -0.02], [-0.06, 0.083, 0.085]] as [[number, number, number], [number, number, number]],
    door: 0,
    sit: 1,
  };
}

let frameObj: THREE.Object3D | null = null;
function pianoFrame() {
  if (!frameObj) {
    frameObj = new THREE.Object3D();
    frameObj.position.copy(PIANO_POS);
    frameObj.rotation.y = PIANO_YAW;
  }
  frameObj.updateMatrixWorld(true);
  return frameObj;
}

/** matriks dunia headGroup pianis pada waktu t (identik dengan StickmanView.applyWorldPose + skala Wardrobe) */
export function headMatrixAt(t: number, out = new THREE.Matrix4()) {
  const wp = createWorldPose();
  buildPose(pianoFrame(), pianistSample(t) as unknown as Parameters<typeof buildPose>[1], wp);
  const s = PIANIST_SCALE;
  const group = new THREE.Matrix4().compose(wp.pelvis.clone().multiplyScalar(1 - s), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
  const head = new THREE.Matrix4().compose(wp.headC, wp.headQ, new THREE.Vector3(1, 1, 1));
  return out.multiplyMatrices(group, head);
}

/** matriks lokal otak (di dalam headGroup) */
export function brainLocalMatrix(out = new THREE.Matrix4()) {
  return out.compose(BRAIN_OFFSET, new THREE.Quaternion(), new THREE.Vector3(BRAIN_SCALE, BRAIN_SCALE, BRAIN_SCALE));
}

/** matriks lokal kolom mikro (di dalam grup otak): +y = normal permukaan, +x = arah anterior di bidang singgung */
export function microLocalMatrix(out = new THREE.Matrix4()) {
  const n = SITE_N.clone();
  const ant = new THREE.Vector3(0, 0, 1);
  const tx = ant.addScaledVector(n, -ant.dot(n)).normalize();
  const tz = new THREE.Vector3().crossVectors(tx, n).normalize();
  const basis = new THREE.Matrix4().makeBasis(tx, n, tz);
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);
  const origin = SITE_POS.clone().addScaledVector(n, -MICRO_PIA_Y * MICRO_UNIT);
  return out.compose(origin, q, new THREE.Vector3(MICRO_UNIT, MICRO_UNIT, MICRO_UNIT));
}

/** mikro (unit 10 µm) → dunia, dengan kepala dalam pose tahan-diam */
export function microToWorld(out = new THREE.Matrix4()) {
  const h = headMatrixAt((FREEZE.in1 + FREEZE.out0) / 2);
  return out.multiplyMatrices(h, brainLocalMatrix()).multiply(microLocalMatrix());
}
/** otak (mm) → dunia, pada waktu t */
export function brainToWorld(t: number, out = new THREE.Matrix4()) {
  return out.multiplyMatrices(headMatrixAt(t), brainLocalMatrix());
}
