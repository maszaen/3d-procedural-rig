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
import { DIM } from '../dims';
import { Locomotion } from '../locomotion';
import { clamp, smoothstep, wrapAngle } from '../mathx';
import type { NavSystem } from '../nav';
import { Rig } from '../rig';
import { Terrain } from '../terrain';
import { captureWorldPose, createWorldPose } from '../worldPose';
import type { HandShape } from './handshapes';
import { MIDFOOT, type Human } from './human';
import { balance, closeStep, copyFrame } from './balance';
import { note } from './moveList';
import { BodyTake, takeFrame, type TakeFrame } from './take';
import { turnOnSpot } from './turning';

export type Stance = 'stand' | 'sneak' | 'crouch';
type Ever<V> = V | ((t: number) => V);
export interface TravelOpts {
  /** Laju, meter per detik: 0,8 lesu, 1,35 jalan biasa, 0,7 mengendap, 4 lari kecil, 7 lari kencang, 9 lari sekencang-kencangnya. */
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
  /** Jalurnya disusuri rapat, tikungannya tidak dipotong: lewat pintu, memutari sudut meja. */
  tight?: boolean;
  /**
   * Paling besar dorongan ke samping waktu menikung, m/dtk²: lajunya turun sebelum tikungan yang tajam dan naik lagi sesudahnya, seperti
   * orang sungguhan. 5,5 = lari sekencang-kencangnya. Tanpa ini lajunya tetap di tikungan apa pun.
   */
  corner?: number;
  /** Frame ancang-ancang: badannya sudah condong dan pindah berat, kakinya belum terangkat. Bawaan 7 untuk jalan, 5 untuk lari, 8 mengendap. */
  lead?: number;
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
  /** Pangkal lengannya di frame `t`, ruang set. */
  shoulder(t: number, side: 'L' | 'R'): T.Vector3;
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

/** Laju terbesar di tiap titik jalurnya (meter) supaya tikungannya sanggup dibelok: mengerem sebelum, memacu lagi sesudahnya. */
function paces(pts: Array<[number, number]>, top: number, corner: number) {
  const n = pts.length, gap = (i: number, k: number) => Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]), tight = pts.map((_, i) => {
    const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4);
    if (i - a < 2 || b - i < 2) return top;
    const area = Math.abs((pts[i][0] - pts[a][0]) * (pts[b][1] - pts[a][1]) - (pts[i][1] - pts[a][1]) * (pts[b][0] - pts[a][0])) / 2;
    return area < 1e-4 ? top : Math.min(top, Math.sqrt((corner * gap(a, i) * gap(i, b) * gap(a, b)) / (4 * area)));
  }), v = tight.map((_, i) => Math.min(...tight.slice(Math.max(0, i - 2), i + 3)));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 7 * gap(i, i + 1)));
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.max(2.5, Math.sqrt(v[i - 1] ** 2 + 2 * 6 * gap(i, i - 1))));
  return v;
}

/** Berapa frame dari berdiri di titik pertama sampai lewat titik terakhirnya, untuk mengatur siapa berangkat kapan. */
export function wayTime(way: Array<[number, number]>, speed: number, corner = 1e6) {
  const pts = smoothWay(way), v = paces(pts, speed, corner);
  let sum = 0.3, now = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), next = Math.min(v[i], Math.sqrt(now * now + 2 * 6 * d)); sum += d / Math.max(0.6, (now + next) / 2); now = next; }
  return sum * 24;
}

/** Rekam perjalanan dari tempat `h` berdiri di frame `t0` lewat titik-titik `way` (ruang set), lalu pasang jadi badannya. `rolling`: titik pertamanya tempat ia berada di `t0`. */
export function travel(h: Human, t0: number, way: Array<[number, number]>, o: TravelOpts = {}): Travel {
  // Berputar saja, sambil berdiri: langkahnya direncanakan, bukan diserahkan ke mesin jalan.
  if (!way.length && o.turn !== undefined && !o.stance && !o.low && h.get('hip', t0) > 0.93) {
    const by = (wrapAngle((o.turn - h.get('yaw', t0)) * DEG) / DEG), r = turnOnSpot(h, t0, by, { swivel: o.swivel, arms: o.swing ?? 0, in: o.in, out: o.out }), k = (t: number) => r.at(clamp(t, r.from, r.to)), last = k(r.to), s = h.home.scale;
    note(h, t0, 'berputar', `ke ${Math.round(((o.turn % 360) + 360) % 360)} derajat`);
    return {
      from: t0, to: r.to, arrive: r.arrive, steps: r.steps, at: (t) => k(t).pelvis.clone().setY(k(t).floor), speed: () => 0,
      shoulder: (t, side) => new T.Vector3((side === 'L' ? 1 : -1) * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(k(t).torso).multiplyScalar(s).add(k(t).pelvis),
      end: { x: last.pelvis.x - Math.sin(last.yaw) * MIDFOOT * s, z: last.pelvis.z - Math.cos(last.yaw) * MIDFOOT * s, yaw: last.yaw / DEG },
    };
  }
  const s = h.home.scale, rush = typeof o.speed === 'number' ? clamp(o.speed / (o.stance ? 9 : 7), 1, 1.3) : 1, tick = (o.sec ?? 1 / 24) / SUB, y0 = h.get('y', t0), swing = Array.isArray(o.swing) ? o.swing : ([o.swing ?? 1, o.swing ?? 1] as [number, number]);
  const start: [number, number] = o.rolling ? way[0] : [h.get('x', t0), h.get('z', t0)], pts = smoothWay(o.rolling ? way : [start, ...way]).map(([x, z]): [number, number] => [x / s, z / s]);
  const terrain = new Terrain();
  if (o.floor) terrain.baseFn = (x, z) => (o.floor!(x * s, z * s) - y0) / s;
  const loco = new Locomotion(terrain), go = (t: number) => ever(o.speed, t, 1.35) / s / rush, first = pts[Math.min(1, pts.length - 1)], ahead = Math.atan2(first[0] - pts[0][0], first[1] - pts[0][1]);
  const yaw0 = o.rolling ? (typeof o.face === 'number' ? o.face * DEG : ahead) : h.get('yaw', t0) * DEG;
  /** Laju di atas batas mesin langkahnya: jamnya dipercepat, tapi tidak selagi menolak berangkat dan mengerem, supaya tenaganya tetap tenaga orang. */
  const goal0 = pts[pts.length - 1], hurry = (t: number) => (rush === 1 ? 1 : 1 + (rush - 1) * (o.rolling ? 1 : smoothstep(4, 30, t - t0)) * smoothstep(1, 1 + (go(t0) * s) ** 2 / 9, Math.hypot(goal0[0] - loco.x, goal0[1] - loco.z) * s));
  /** Batas laju karena tikungan di tempatnya sekarang, meter per detik. */
  const limits = o.corner && pts.length > 8 ? paces(pts.map(([x, z]): [number, number] => [x * s, z * s]), go(t0) * s * rush, o.corner) : null;
  let near = 0;
  const allowed = () => {
    if (!limits) return Infinity;
    const far = (i: number) => (pts[i][0] - loco.x) ** 2 + (pts[i][1] - loco.z) ** 2;
    for (let i = near + 1; i < Math.min(pts.length, near + 12); i++) if (far(i) <= far(near)) near = i;
    return limits[Math.min(pts.length - 1, near + 1)];
  };
  let dt = tick, boost = 1;
  const steer = (t: number) => {
    boost = hurry(t);
    let want = go(t);
    const most = allowed() / s;
    if (want * boost > most) { const k = most / (want * boost), b = Math.max(1, boost * k); want *= (boost * k) / b; boost = b; }
    dt = tick * boost;
    loco.stance = ever(o.stance, t, 'stand'); loco.crouchTarget = ever(o.low, t, 0);
    const face = ever<number | null>(o.face, t, null);
    loco.faceTo(face === null ? null : face * DEG);
    if (loco.cmd.mode === 'target') loco.cmd.speed = clamp(want, 0.05, 7.5);
  };
  const follow = (list: Array<[number, number]>) => {
    const [x, z] = list[list.length - 1];
    loco.moveTo(x, z, clamp(go(t0), 0.05, 7.5));
    if (list.length > 2) { loco.path = list.slice(1).map(([px, pz]) => ({ x: px, z: pz })); loco.pathIdx = 0; }
    // Mesinnya boleh langsung ke titik berikutnya kalau garisnya bebas. Di sini jawabannya selalu tidak bebas.
    if (o.tight) loco.nav = { findPath: () => null, segmentClear: () => false } as unknown as NavSystem;
  };
  const rigFor = () => new Rig(loco), sway = o.sway ?? 1, eul = new T.Euler(), qy = new T.Quaternion(), wp = createWorldPose(), q = takeFrame(), up = new T.Vector3(), rel = (a: T.Vector3, b: T.Vector3) => b.subVectors(a, wp.pelvis);
  let rig: Rig, yaw = yaw0;
  /** Satu frame rekaman dari mesin langkahnya sekarang. */
  const snap = () => {
    captureWorldPose(loco, rig, wp);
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
    }
    q.yaw = yaw; q.floor = loco.groundS.value * s + y0;
    return copyFrame(q);
  };
  /** Rekaman sebelum dan sesudah gambarnya: keseimbangan orang yang sedang berlari dihitung dari langkah sebelum dan sesudahnya juga. */
  const BEFORE = 24, AFTER = 20, pre: TakeFrame[] = [];
  /** Arah berangkatnya jauh dari hadapnya: berbalik dulu di tempat, baru melangkah. */
  let pivot = !o.rolling && pts.length > 1 && o.face === undefined && Math.abs(wrapAngle(ahead - yaw0)) > 0.8;
  if (o.rolling) {
    // Ancang-ancang di garis lurus sebelum gambarnya, supaya di frame pertama ia tepat di titik pertama dengan laju penuh.
    const warm = Math.round((0.9 + go(t0) * 0.16) * 24) + BEFORE, ux = Math.sin(ahead), uz = Math.cos(ahead);
    let back = 0;
    for (const real of [false, true]) {
      loco.reset(pts[0][0] - ux * back, pts[0][1] - uz * back, yaw0, 0);
      rig = rigFor();
      steer(t0);
      loco.stanceSneakS = loco.stance === 'sneak' ? 1 : 0; loco.stanceCrouchS = loco.stance === 'crouch' ? 1 : 0;
      follow([[loco.x, loco.z], [loco.x + ux * 0.01, loco.z + uz * 0.01], ...(real ? pts : [[pts[0][0] + ux * 90, pts[0][1] + uz * 90] as [number, number]])]);
      const x0 = loco.x, z0 = loco.z;
      for (let n = 0; n < warm; n++) {
        if (real && n >= warm - BEFORE) pre.push(snap());
        for (let i = 0; i < SUB; i++) { steer(t0); loco.step(dt); rig.update(dt); }
      }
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
    // Sudah rendah sebelum berangkat: mesinnya mulai dari tinggi badannya sekarang, supaya ia tidak berdiri sekejap di frame pertamanya.
    if (stance !== 'stand' && sunk > 0.12) { loco.pelvisY = DIM.ankleH + DIM.L * h.get('hip', t0); loco.pelvisYS.reset(loco.pelvisY); }
    rig = rigFor();
    if (pts.length > 1 && !pivot) follow(pts);
  }

  const D = o.rolling ? 0 : (o.lead ?? (pivot ? 3 : ever(o.stance, t0, 'stand') !== 'stand' ? 9 : go(t0) * s * rush > 3 ? 6 : 8)), raws: TakeFrame[] = [], pace: number[] = [], last0 = o.until === undefined ? Infinity : Math.round(o.until - t0) - D;
  let arrive = Infinity, calm = 0, turned = o.turn === undefined, facing: number | null = null, stuck = 0;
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
    raws.push(snap()); pace.push(loco.speed * s * (limits ? boost : hurry(t)));
    // Sisa jaraknya terlalu pendek untuk satu langkah: itu sudah sampai.
    stuck = arrive === Infinity && !pivot && n > 12 && loco.speed < 0.02 ? stuck + 1 : 0;
    if (stuck > 5) loco.stopCommand();
    if (arrive === Infinity && n && !pivot && loco.cmd.mode === 'none') arrive = n;
    if (arrive < Infinity && !turned && Math.abs(wrapAngle(o.turn! * DEG - loco.heading)) < 0.03) turned = true;
    calm = loco.state === 'idle' && loco.speed < 0.01 && arrive < Infinity && turned ? calm + 1 : 0;
    if (calm > 3 || n > 24 * 240 || n >= last0 + AFTER) break;
  }
  // Jejak kakinya dari mesin langkah, jalannya badan dari keseimbangannya.
  const fps = 1 / tick / SUB, end = arrive < Infinity ? Math.min(raws.length, arrive + 1) : raws.length, closing = arrive < Infinity ? closeStep(raws.slice(0, end), s, fps) : null;
  let all = raws;
  if (closing) {
    // Mesinnya masih merayap ke titik tujuannya sesudah langkah penutup itu. Orangnya sudah sampai: sisanya dibuang, putarannya di tempat menyusul.
    all = [...closing.raw, ...raws.slice(end)];
    arrive = Math.min(arrive - (end - closing.raw.length), closing.to + 1);
    // Ayunan lengan dan condongnya mereda, tidak terpotong bersama bagian yang dibuang.
    const swung = all[closing.to], calmer = 11;
    while (all.length < closing.to + calmer + 1) all.push(copyFrame(all[all.length - 1]));
    for (let m = 1; m < calmer; m++) {
      const k = (all[closing.to + m] = copyFrame(all[closing.to + m])), u = smoothstep(0, calmer, m), w = 1 - u;
      k.torso.slerp(swung.torso, w); k.head.slerp(swung.head, w);
      for (const i of [0, 1] as const) { k.elbow[i].lerp(swung.elbow[i], w); k.hand[i].lerp(swung.hand[i], w); }
    }
  }
  const need = last0 < Infinity ? last0 + 1 : 0;
  while (all.length < need || (calm > 0 && all.length < arrive + fps * 0.4)) all.push(copyFrame(all[all.length - 1]));
  const even = balance([...pre, ...all], { scale: s, lead: D, rolling: o.rolling, open: calm < 1 && arrive === Infinity, closing: closing ? { from: closing.from + pre.length, to: closing.to + pre.length } : undefined, fps }).slice(pre.length, need ? pre.length + D + need : undefined);
  const take = new BodyTake(t0, s), steps: Travel['steps'] = [];
  even.forEach((k) => take.push(k));
  arrive = arrive < Infinity ? t0 + D + arrive : Infinity;
  // Tapak: kaki yang tadi melayang menumpu lagi, di tempat yang lain.
  const at0 = (k: TakeFrame, i: 0 | 1) => k.ankle[i].clone().multiplyScalar(s).add(k.pelvis), from0 = [at0(even[0], 0), at0(even[0], 1)];
  for (let n = 1; n < even.length; n++) for (const i of [0, 1] as const) {
    if (even[n].down[i] < 0.5 || even[n - 1].down[i] > 0.5) continue;
    const p = at0(even[n], i);
    if (p.distanceTo(from0[i]) > 0.05 * s || (o.rolling && !steps.length)) steps.push({ t: t0 + n - 0.5, side: i ? 'R' : 'L' });
    from0[i] = p;
  }
  for (let i = 0; i < D; i++) pace.unshift(0);
  if (closing) for (let i = D + closing.from; i < pace.length; i++) pace[i] *= 1 - smoothstep(D + closing.from, D + closing.to, i);
  const to = take.to, list = Array.from({ length: take.length }, (_, i) => take.at(t0 + i)), last = list[list.length - 1], find = (t: number) => take.at(t);
  const shape = o.hands === undefined ? (Math.max(...pace) > 3 ? 'longgar' : null) : o.hands;
  if (shape) (['L', 'R'] as const).forEach((side, i) => { if (swing[i] > 0.5) h.hand(t0, side, shape, o.rolling ? 0.1 : 8); });
  h.perform(take, { in: o.rolling ? 0 : (o.in ?? Math.max(5, D)), out: o.out ?? 8, arrive: Math.min(arrive, to), arms: swing, steps });
  const top = Math.max(...pace), far = list.reduce((d, k, i) => (i ? d + Math.hypot(k.pelvis.x - list[i - 1].pelvis.x, k.pelvis.z - list[i - 1].pelvis.z) : 0), 0);
  note(h, t0, far < 0.25 ? 'berputar' : ever(o.stance, t0, 'stand') !== 'stand' ? 'mengendap' : top > 3 ? 'lari' : 'jalan', far < 0.25 ? `ke ${Math.round(((last.yaw / DEG) % 360 + 360) % 360)} derajat` : `${far.toFixed(1)} m, paling cepat ${top.toFixed(1)} m/dtk`);
  return {
    from: t0, to, arrive: Math.min(arrive, to), steps,
    at: (t) => find(t).pelvis.setY(find(t).floor),
    shoulder: (t, side) => { const k = find(t); return new T.Vector3((side === 'L' ? 1 : -1) * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(k.torso).multiplyScalar(s).add(k.pelvis); },
    speed: (t) => pace[clamp(Math.round(t - t0), 0, pace.length - 1)],
    end: { x: last.pelvis.x - Math.sin(last.yaw) * MIDFOOT * s, z: last.pelvis.z - Math.cos(last.yaw) * MIDFOOT * s, yaw: last.yaw / DEG },
  };
}
