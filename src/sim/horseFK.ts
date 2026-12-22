import * as THREE from 'three';

export const LEG_SIDES = ['FL', 'FR', 'HL', 'HR'] as const;
const DEG = Math.PI / 180;

/** Batas rig dalam derajat, dipakai bersama oleh model dan kontrol Studio. */
export const HORSE_LIMITS: Record<string, [number, number]> = {
  'spine.ry': [-20, 20],
  'neck.rx': [-35, 85], 'neck.ry': [-55, 55], 'neck.rz': [-20, 20],
  'head.rx': [-45, 45], 'head.ry': [-30, 30], 'head.rz': [-30, 30],
  'ears.rx': [-70, 25], 'ear.rx': [-70, 25], 'ear.ry': [-90, 90],
  'tail.rx': [-25, 90], 'tail.ry': [-70, 70],
  'shoulder.rx': [-30, 35], 'hip.rx': [-25, 35],
  'shoulder.rz': [-10, 20], 'hip.rz': [-10, 20],
  'carpus.rx': [0, 140], 'hock.rx': [15, 130],
  'fetlock.rx': [-100, 75], 'hoof.rx': [-60, 25],
};

export interface HorseJoints {
  offsets: Record<string, number>;
  range: Record<string, [number, number]>;
  angle: Record<string, number>;
}

export function horseAngle(joints: HorseJoints, id: string, base = 0) {
  const [lo, hi] = HORSE_LIMITS[id.replace(/_[FH]?[LR]\./, '.')];
  const min = Math.min(0, lo - base), max = Math.max(0, hi - base);
  joints.range[id] = [min, max];
  return joints.angle[id] = base + THREE.MathUtils.clamp(joints.offsets[id] ?? 0, min, max);
}

/** FK sesudah IK, di ruang lokal kuda. Putaran ikut membawa semua segmen di bawah sendi. */
export function applyHorseLegFK(
  joints: HorseJoints, i: number, top: THREE.Vector3, mid: THREE.Vector3,
  fet: THREE.Vector3, hoof: THREE.Vector3, shoe: THREE.Quaternion
) {
  const front = i < 2;
  const side = i % 2 === 0 ? 1 : -1;
  const suffix = '_' + LEG_SIDES[i];
  const delta = (name: string, axis: string, base: number) =>
    (horseAngle(joints, name + suffix + '.' + axis, base / DEG) * DEG - base);
  const swing = (v: THREE.Vector3) => Math.atan2(v.z, -v.y);
  const u = mid.clone().sub(top).normalize();
  const l = fet.clone().sub(mid).normalize();
  const foot = hoof.clone().sub(fet).normalize();
  const upper = front ? 'shoulder' : 'hip';
  const pitch = swing(u);
  const flex = delta(upper, 'rx', pitch);
  const spread = delta(upper, 'rz', Math.asin(THREE.MathUtils.clamp(side * u.x, -1, 1)));
  const bend = delta(front ? 'carpus' : 'hock', 'rx', u.angleTo(l));
  const fetlock = delta('fetlock', 'rx', Math.atan2(foot.y * l.z - foot.z * l.y, foot.y * l.y + foot.z * l.z));
  const tip = delta('hoof', 'rx', 0);
  const q = new THREE.Quaternion();
  const x = new THREE.Vector3(1, 0, 0);
  const rotate = (pivot: THREE.Vector3, ...points: THREE.Vector3[]) => {
    for (const p of points) p.sub(pivot).applyQuaternion(q).add(pivot);
    shoe.premultiply(q);
  };
  // Urutan dari ujung ke pangkal agar sumbu lokal ikut terbawa rotasi induk.
  if (tip) shoe.multiply(q.setFromAxisAngle(x, -tip));
  if (Math.abs(fetlock) > 1e-9) {
    q.setFromAxisAngle(x, -fetlock);
    rotate(fet, hoof);
  }
  if (Math.abs(bend) > 1e-9) {
    const axis = u.cross(l);
    if (axis.lengthSq() < 1e-8) axis.copy(x).multiplyScalar(front ? 1 : -1);
    q.setFromAxisAngle(axis.normalize(), bend);
    rotate(mid, fet, hoof);
  }
  if (Math.abs(spread) > 1e-9) {
    const axis = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    q.setFromAxisAngle(axis, side * spread);
    rotate(top, mid, fet, hoof);
  }
  if (Math.abs(flex) > 1e-9) {
    q.setFromAxisAngle(x, -flex);
    rotate(top, mid, fet, hoof);
  }
}
