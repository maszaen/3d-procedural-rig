/**
 * Berjalan, berlari, mengendap, dan jongkok memakai animasi prosedural aplikasi: mesin langkah yang sama dengan Playtest
 * (`Locomotion` dan `Rig`). Ia menyusuri jalurnya, melangkah, menekuk di tikungan, mengerem, dan berhenti. Hasilnya direkam sekali,
 * lalu jadi badan pemerannya. Gaya tiap tokoh (bungkuk, dagu turun, ayunan lengan) ditulis di atasnya.
 *
 *   const pulang = travel(jack, f(0), [[2, 0], [6, 3]], { speed: 0.9, swing: 0.5 });
 *   const lari = travel(jack, f(0), [[-40, 0]], { speed: 7.2, rolling: true, until: f(120) });
 *   stage.footsteps(jack, 'langkah', f(0), pulang.to);
 */
import * as T from 'three';
import { Locomotion } from '../locomotion';
import { clamp, wrapAngle } from '../mathx';
import { Rig } from '../rig';
import { Terrain } from '../terrain';
import { captureWorldPose, createWorldPose } from '../worldPose';
import type { HandShape } from './handshapes';
import type { Human } from './human';
import { BodyTake, takeFrame } from './take';

export type Stance = 'stand' | 'sneak' | 'crouch';
type Ever<V> = V | ((t: number) => V);
export interface TravelOpts {
  /** Laju, meter per detik: 0,8 lesu, 1,35 jalan biasa, 0,7 mengendap, 4 lari kecil, 7 lari kencang. */
  speed?: Ever<number>;
  /** `sneak` = mengendap dengan lutut menekuk, `crouch` = jongkok rendah di balik sesuatu. */
  stance?: Ever<Stance>;
  /** Hadap yang ditahan selagi bergerak, derajat: mundur atau menyamping sambil menatap sesuatu. null = ke arah jalannya. */
  face?: Ever<number | null>;
  /** Sesudah sampai, berputar di tempat ke hadap ini, derajat. */
  turn?: number;
  /** Secepat apa berputarnya, derajat per detik: 90 = ragu, 170 = biasa, 400 = kaget. Berlaku juga untuk berbalik di tempat sebelum berangkat. */
  swivel?: number;
  /** Lutut lebih menekuk dan badan lebih turun: lelah atau membawa beban, 0..1. */
  low?: Ever<number>;
  /** Besar ayunan kedua lengan (atau [kiri, kanan]). 0 = lengannya sepenuhnya milik pose dan pegangannya. */
  swing?: number | [number, number];
  /** Bentuk tangan yang ikut mengayun. Bawaan: kepalan longgar saat berlari, selain itu dibiarkan. */
  hands?: HandShape | null;
  /** Badan melenggok ke kiri dan kanan mengikuti langkahnya: 1 = biasa, 2 = orang besar. */
  sway?: number;
  /** Sudah bergerak dengan laju penuh di frame pertamanya, untuk gambar yang dipotong di tengah jalan. */
  rolling?: boolean;
  /** Rekam sampai frame ini, walau belum sampai. Tanpa ini: sampai ia berhenti dan diam. */
  until?: number;
  /** Tinggi lantai menurut letak (ruang set). Tanpa ini datar setinggi pijakannya sekarang. */
  floor?: (x: number, z: number) => number;
  /** Lama menyatu dengan pose sebelum dan sesudahnya, frame. */
  in?: number; out?: number;
  /** Detik per frame akting. Isi `pace / 24` di film yang temponya bukan 1. */
  sec?: number;
}
export interface Travel {
  from: number; to: number;
  /** Frame saat tiba di ujung jalurnya. */
  arrive: number;
  /** Tiap kali sepatunya menapak. */
  steps: Array<{ t: number; side: 'L' | 'R' }>;
  at(t: number): T.Vector3;
  /** Laju, meter per detik. */
  speed(t: number): number;
  /** Tempat ia berhenti. */
  end: { x: number; z: number; yaw: number };
}
const DEG = Math.PI / 180, SUB = 5, ever = <V,>(v: Ever<V> | undefined, t: number, base: V): V => (v === undefined ? base : typeof v === 'function' ? (v as (t: number) => V)(t) : v);

/** Jalur halus lewat titik-titiknya, tiap 30 cm. */
function smoothWay(pts: Array<[number, number]>) {
  if (pts.length < 3) return pts;
  const curve = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), n = Math.max(2, Math.ceil(curve.getLength() / 0.3));
  return curve.getSpacedPoints(n).map((p): [number, number] => [p.x, p.z]);
}

/** Rekam perjalanan dari tempat `h` berdiri di frame `t0` lewat titik-titik `way` (ruang set), lalu pasang jadi badannya. `rolling`: titik pertamanya tempat ia berada di `t0`. */
export function travel(h: Human, t0: number, way: Array<[number, number]>, o: TravelOpts = {}): Travel {
  const s = h.home.scale, dt = (o.sec ?? 1 / 24) / SUB, y0 = h.get('y', t0), swing = Array.isArray(o.swing) ? o.swing : ([o.swing ?? 1, o.swing ?? 1] as [number, number]);
  const start: [number, number] = o.rolling ? way[0] : [h.get('x', t0), h.get('z', t0)], pts = smoothWay(o.rolling ? way : [start, ...way]).map(([x, z]): [number, number] => [x / s, z / s]);
  const terrain = new Terrain();
  if (o.floor) terrain.baseFn = (x, z) => (o.floor!(x * s, z * s) - y0) / s;
  const loco = new Locomotion(terrain), go = (t: number) => ever(o.speed, t, 1.35) / s, first = pts[Math.min(1, pts.length - 1)], ahead = Math.atan2(first[0] - pts[0][0], first[1] - pts[0][1]);
  const yaw0 = o.rolling ? (typeof o.face === 'number' ? o.face * DEG : ahead) : h.get('yaw', t0) * DEG;
  const steer = (t: number) => {
    loco.stance = ever(o.stance, t, 'stand'); loco.crouchTarget = ever(o.low, t, 0);
    const face = ever<number | null>(o.face, t, null);
    loco.faceTo(face === null ? null : face * DEG);
    if (loco.cmd.mode === 'target') loco.cmd.speed = clamp(go(t), 0.05, 7.5);
  };
  const follow = (list: Array<[number, number]>) => {
    const [x, z] = list[list.length - 1];
    loco.moveTo(x, z, clamp(go(t0), 0.05, 7.5));
    if (list.length > 2) { loco.path = list.slice(1).map(([px, pz]) => ({ x: px, z: pz })); loco.pathIdx = 0; }
  };
  const rigFor = () => new Rig(loco);
  /** Arah berangkatnya jauh dari hadapnya: berbalik dulu di tempat, baru melangkah. */
  let rig: Rig, pivot = !o.rolling && pts.length > 1 && o.face === undefined && Math.abs(wrapAngle(ahead - yaw0)) > 0.8;
  if (o.rolling) {
    // Ancang-ancang di garis lurus sebelum gambarnya, supaya di frame pertama ia tepat di titik pertama dengan laju penuh.
    const warm = Math.round((0.9 + go(t0) * 0.16) * 24), ux = Math.sin(ahead), uz = Math.cos(ahead);
    let back = 0;
    for (const real of [false, true]) {
      loco.reset(pts[0][0] - ux * back, pts[0][1] - uz * back, yaw0, 0);
      rig = rigFor();
      steer(t0);
      loco.stanceSneakS = loco.stance === 'sneak' ? 1 : 0; loco.stanceCrouchS = loco.stance === 'crouch' ? 1 : 0;
      follow([[loco.x, loco.z], [loco.x + ux * 0.01, loco.z + uz * 0.01], ...(real ? pts : [[pts[0][0] + ux * 90, pts[0][1] + uz * 90] as [number, number]])]);
      const x0 = loco.x, z0 = loco.z;
      for (let i = 0; i < warm * SUB; i++) { steer(t0); loco.step(dt); rig.update(dt); }
      back = Math.hypot(loco.x - x0, loco.z - z0);
    }
  } else {
    // Mulai dari letak kedua telapaknya yang sekarang.
    const st = h.get('stance', t0), sg = h.get('stag', t0), c = Math.cos(yaw0), n = Math.sin(yaw0), feet = h.footing(t0), ankle = (sd: 1 | -1) => (feet ? { x: feet[sd > 0 ? 0 : 1].x / s, z: feet[sd > 0 ? 0 : 1].z / s } : { x: pts[0][0] + c * st * sd + n * sg * sd, z: pts[0][1] - n * st * sd + c * sg * sd });
    loco.reset(pts[0][0], pts[0][1], yaw0, 0);
    loco.handoffFromExternal({ x: pts[0][0], z: pts[0][1], y: 0, vx: 0, vz: 0, heading: yaw0, leftAnkle: ankle(1), rightAnkle: ankle(-1) });
    // Sudah jongkok sebelum berangkat: tidak berdiri dulu.
    const stance = ever(o.stance, t0, 'stand'), sunk = clamp((0.95 - h.get('hip', t0)) / 0.24, 0, 1);
    if (stance === 'crouch') loco.stanceCrouchS = sunk;
    if (stance === 'sneak') loco.stanceSneakS = Math.min(1, sunk * 2);
    rig = rigFor();
    if (pts.length > 1 && !pivot) follow(pts);
  }

  const take = new BodyTake(t0, s), wp = createWorldPose(), q = takeFrame(), steps: Travel['steps'] = [], pace: number[] = [], up = new T.Vector3(), rel = (a: T.Vector3, b: T.Vector3) => b.subVectors(a, wp.pelvis);
  let yaw = yaw0, was = [1, 1], arrive = Infinity, calm = 0, turned = o.turn === undefined, facing: number | null = null, stuck = 0;
  const sway = o.sway ?? 1, eul = new T.Euler(), qy = new T.Quaternion();
  for (let n = 0; ; n++) {
    const t = t0 + n;
    if (n) for (let i = 0; i < SUB; i++) {
      steer(t);
      if (pivot || (arrive < Infinity && o.turn !== undefined)) {
        const goal = pivot ? ahead : o.turn! * DEG, most = (o.swivel ?? (pivot && go(t) > 3 ? 420 : pivot ? 210 : 170)) * DEG * dt;
        facing ??= loco.heading;
        loco.faceTo((facing += clamp(wrapAngle(goal - facing), -most, most)));
        if (pivot && Math.abs(wrapAngle(goal - loco.heading)) < 0.5) { pivot = false; facing = null; loco.faceTo(null); follow(pts); }
      }
      loco.step(dt); rig!.update(dt);
    }
    captureWorldPose(loco, rig!, wp);
    yaw += wrapAngle(loco.heading - yaw);
    q.pelvis.copy(wp.pelvis).multiplyScalar(s); q.pelvis.y += y0;
    q.torso.copy(wp.torsoQ); q.head.copy(wp.headQ);
    if (sway !== 1) {
      // Lenggok: miring dan geser pinggulnya dibesarkan di sekitar garis jalannya.
      qy.setFromAxisAngle(up.set(0, 1, 0), loco.heading);
      eul.setFromQuaternion(qy.clone().invert().multiply(q.torso), 'YXZ'); eul.z *= sway; eul.y *= 1 + (sway - 1) * 0.4;
      q.torso.setFromEuler(eul).premultiply(qy);
      const extra = loco.sway * (sway - 1) * s; q.pelvis.x += Math.cos(loco.heading) * extra; q.pelvis.z -= Math.sin(loco.heading) * extra;
    }
    q.axis.subVectors(wp.hip[0], wp.hip[1]).normalize();
    const px = q.pelvis.x / s - wp.pelvis.x, pz = q.pelvis.z / s - wp.pelvis.z;
    for (const i of [0, 1] as const) {
      rel(wp.knee[i], q.knee[i]); rel(wp.ankle[i], q.ankle[i]); rel(wp.elbow[i], q.elbow[i]); rel(wp.hand[i], q.hand[i]);
      // Pinggul yang melenggok tidak menggeser telapaknya.
      q.knee[i].x -= px * 0.5; q.knee[i].z -= pz * 0.5; q.ankle[i].x -= px; q.ankle[i].z -= pz;
      q.toe[i].subVectors(wp.toe[i], wp.ankle[i]).normalize();
      const leg = loco.legs[i]; q.foot[i] += wrapAngle(leg.yaw - q.foot[i]);
      q.down[i] = leg.mode === 'stance' ? 1 : 0;
      if (q.down[i] && !was[i]) steps.push({ t: t - 0.5, side: i ? 'R' : 'L' });
      was[i] = q.down[i];
    }
    q.yaw = yaw; q.floor = loco.groundS.value * s + y0;
    take.push(q); pace.push(loco.speed * s);
    // Sisa jaraknya terlalu pendek untuk satu langkah: itu sudah sampai.
    stuck = arrive === Infinity && !pivot && n > 12 && loco.speed < 0.02 ? stuck + 1 : 0;
    if (stuck > 5) loco.stopCommand();
    if (arrive === Infinity && n && !pivot && loco.cmd.mode === 'none') arrive = t;
    if (arrive < Infinity && !turned && Math.abs(wrapAngle(o.turn! * DEG - loco.heading)) < 0.03) turned = true;
    calm = loco.state === 'idle' && loco.speed < 0.01 && arrive < Infinity && turned ? calm + 1 : 0;
    if (o.until !== undefined ? t + 1 > o.until : calm > 3 || n > 24 * 240) break;
  }
  const to = take.to, list = Array.from({ length: take.length }, (_, i) => take.at(t0 + i)), last = list[list.length - 1], find = (t: number) => take.at(t);
  const shape = o.hands === undefined ? (Math.max(...pace) > 3 ? 'longgar' : null) : o.hands;
  if (shape) (['L', 'R'] as const).forEach((side, i) => { if (swing[i] > 0.5) h.hand(t0, side, shape, o.rolling ? 0.1 : 8); });
  h.perform(take, { in: o.rolling ? 0 : (o.in ?? 5), out: o.out ?? 8, arrive: Math.min(arrive, to), arms: swing, steps });
  return {
    from: t0, to, arrive: Math.min(arrive, to), steps,
    at: (t) => find(t).pelvis.setY(find(t).floor),
    speed: (t) => pace[clamp(Math.round(t - t0), 0, pace.length - 1)],
    end: { x: last.pelvis.x, z: last.pelvis.z, yaw: last.yaw / DEG },
  };
}
