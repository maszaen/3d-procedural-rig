/**
 * Batas badan: sendi hanya berputar sejauh sendi manusia, lengan selalu lewat di luar kepala dan badan, dan benda padat tidak
 * bisa ditembus. `Human` memakainya saat menghitung lengan dan tatapan, `filmRules` memakainya saat memeriksa filmnya.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { clamp, lerp, smoothstep } from '../mathx';

type V3 = [number, number, number];
const DEG = Math.PI / 180;

/** Batas putar, derajat. */
export const JOINT = {
  /** siku menekuk paling dalam, dihitung dari lurus */
  elbow: 142,
  /** kepala terhadap dada: menoleh, menunduk, mendongak, miring */
  headYaw: 76, headDown: 46, headUp: 50, headRoll: 32,
  /** punggung berpuntir saat kepala saja tidak cukup */
  spine: 36,
  /** mata: sejauh ini masih nyaman, dan paling jauh */
  eyeYaw: 24, eyePitch: 15, eyeYawMax: 42, eyePitchMax: 32,
};
/** Jarak bahu ke pergelangan paling dekat, menurut batas siku. */
export const nearest = (l1: number, l2: number) => Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos((180 - JOINT.elbow) * DEG));

/* ───────── Benda padat ───────── */

/** Benda yang tidak bisa ditembus. `gap` = jarak ke permukaannya (minus = di dalam), `away` diisi arah menjauhinya. */
export interface Solid {
  name: string; near: T.Vector3; reach: number; gap(p: T.Vector3, away?: T.Vector3): number;
  /** Bentuknya, untuk digambar di panggung uji. */
  box?: { at: V3; size: V3; yaw: number }; rod?: { a: V3; b: V3; r: number };
  /** Bendanya sudah digambar film set, jadi panggung uji tidak menggambar baloknya. */
  drawn?: boolean;
  /** Empuk: badan boleh tenggelam sedalam ini, meter. Kasur, jerami, bantal kursi. */
  soft?: number;
}

/** Kotak: tengah, ukuran, dan putaran tegaknya (derajat). */
export function solidBox(name: string, at: V3, size: V3, yaw = 0): Solid {
  const c = new T.Vector3(...at), h = new T.Vector3(...size).multiplyScalar(0.5), cs = Math.cos(yaw * DEG), sn = Math.sin(yaw * DEG), q = new T.Vector3();
  return {
    name, near: c, reach: h.length(), box: { at, size, yaw },
    gap(p, away) {
      const dx = p.x - c.x, dz = p.z - c.z, x = dx * cs - dz * sn, y = p.y - c.y, z = dx * sn + dz * cs;
      q.set(Math.abs(x) - h.x, Math.abs(y) - h.y, Math.abs(z) - h.z);
      const out = Math.hypot(Math.max(q.x, 0), Math.max(q.y, 0), Math.max(q.z, 0)), deep = Math.max(q.x, q.y, q.z);
      if (away) {
        if (deep > 0) away.set(Math.max(q.x, 0) * Math.sign(x), Math.max(q.y, 0) * Math.sign(y), Math.max(q.z, 0) * Math.sign(z)).normalize();
        else if (deep === q.x) away.set(Math.sign(x) || 1, 0, 0);
        else if (deep === q.y) away.set(0, Math.sign(y) || 1, 0);
        else away.set(0, 0, Math.sign(z) || 1);
        away.set(away.x * cs + away.z * sn, away.y, -away.x * sn + away.z * cs);
      }
      return deep > 0 ? out : deep;
    },
  };
}
/** Batang bulat dari `a` ke `b`: jeruji, tiang, dahan, tali tegang. */
export function solidRod(name: string, a: V3, b: V3, r: number): Solid {
  const from = new T.Vector3(...a), dir = new T.Vector3(...b).sub(from), len = dir.lengthSq() || 1, q = new T.Vector3();
  return {
    name, near: from.clone().addScaledVector(dir, 0.5), reach: Math.sqrt(len) / 2 + r, rod: { a, b, r },
    gap(p, away) {
      q.subVectors(p, from).addScaledVector(dir, -clamp(q.dot(dir) / len, 0, 1));
      const d = q.length();
      if (away) d > 1e-6 ? away.copy(q).multiplyScalar(1 / d) : away.set(0, 0, 1);
      return d - r;
    },
  };
}

/* ───────── Lengan ───────── */

/** Ruang di sekitar satu orang, satuan sebelum diskala. */
export interface Room {
  pelvis: T.Vector3;
  chestQ: T.Quaternion;
  head: T.Vector3;
  /** Jarak ke benda padat terdekat, dan arah menjauhinya. */
  solid?: (p: T.Vector3, away?: T.Vector3) => number;
}
/** Kepala dengan rambutnya, lengan atas dan lengan bawah dengan bajunya, telapak. */
const HEAD = DIM.headR + 0.014, UPPER = 0.042, FORE = 0.034, PALM = 0.03;
/** Badan berbaju, dilihat dari atas: setengah lebar dan setengah tebal. */
const WIDE = 0.146, THICK = 0.118;

const qi = new T.Quaternion(), p0 = new T.Vector3(), p1 = new T.Vector3(), p2 = new T.Vector3(), axis = new T.Vector3(), side0 = new T.Vector3(), side1 = new T.Vector3(), elbow = new T.Vector3(), push = new T.Vector3();

/** Jarak titik ke permukaan badan, `q` = kebalikan putaran dada. `out` diisi arah keluarnya di ruang dada. */
export function torsoGap(p: T.Vector3, room: Room, q: T.Quaternion, out?: T.Vector3) {
  const l = p2.subVectors(p, room.pelvis).applyQuaternion(q), over = Math.max(0, l.y - DIM.torsoLen - 0.02, -0.14 - l.y);
  const kx = l.x / WIDE, kz = l.z / THICK, k0 = Math.hypot(kx, kz), k1 = Math.hypot(kx / WIDE, kz / THICK);
  out?.set(kx / WIDE, 0, kz / THICK).normalize();
  if (out && out.lengthSq() < 0.5) out.set(0, 0, l.z < 0 ? -1 : 1);
  const d = k1 < 1e-6 ? -THICK : (k0 * (k0 - 1)) / k1;
  return over > 0 ? Math.hypot(Math.max(0, d), over) : d;
}

const swing = (a: number) => elbow.copy(side0).multiplyScalar(Math.cos(a)).addScaledVector(side1, Math.sin(a));

/**
 * Cari jalan lengan yang wajar. `hand` = pergelangan yang diminta, `pole` = arah siku yang diminta. Tangan didorong keluar dari
 * kepala, badan, dan benda padat. Sikunya diputar sesedikit mungkin sampai kedua ruas lengan bebas. Keduanya diubah di tempat.
 * Hasilnya sudut putar siku itu (radian, dari arah yang diminta). `bow` = pakai sisi siku ini (untuk lengan yang searah `axis`), bukan
 * yang ditemukan.
 */
export function clearArm(sd: 1 | -1, shoulder: T.Vector3, hand: T.Vector3, pole: T.Vector3, l1: number, l2: number, room: Room, reach = 1, bow?: { axis: T.Vector3; side: T.Vector3 }) {
  qi.copy(room.chestQ).invert();
  const least = nearest(l1, l2), most = (l1 + l2) * Math.max(0.999, reach);
  const settle = () => {
    // Telapak di permukaan, tidak pernah di dalam.
    const h = push.subVectors(hand, room.head), d = h.length(), r = HEAD + PALM * 0.6;
    if (d < r) hand.copy(room.head).addScaledVector(d > 1e-4 ? h.multiplyScalar(1 / d) : h.set(sd, 0, 0).applyQuaternion(room.chestQ), r);
    const g = torsoGap(hand, room, qi, push);
    if (g < PALM * 0.7) hand.addScaledVector(push.applyQuaternion(room.chestQ), PALM * 0.7 - g);
    if (room.solid) { const s = room.solid(hand, push); if (s < PALM) hand.addScaledVector(push, PALM - s); }
    axis.subVectors(hand, shoulder);
    const far = axis.length() || 1e-4;
    if (far < least) hand.copy(shoulder).addScaledVector(axis.multiplyScalar(1 / far), least);
    else if (far > most) hand.copy(shoulder).addScaledVector(axis.multiplyScalar(1 / far), most);
  };
  /** Seberapa salah letak siku di sudut `a`: 1 = satu sentimeter menembus. */
  let along = 0, off = 0;
  const wrong = (a: number) => {
    const e = swing(a).multiplyScalar(off).addScaledVector(axis, along).add(shoulder);
    let bad = 0;
    const need = (gap: number, want: number) => { if (gap < want) bad += ((want - gap) * 100) ** 2; };
    for (const u of [0.4, 0.7, 1]) {
      p0.copy(shoulder).lerp(e, u);
      need(p0.distanceTo(room.head), HEAD + UPPER);
      if (u > 0.6) need(torsoGap(p0, room, qi), -0.004);
      if (room.solid && u > 0.5) need(room.solid(p0), UPPER);
    }
    for (const u of [0.2, 0.45, 0.7, 0.95]) {
      p0.copy(e).lerp(hand, u);
      need(p0.distanceTo(room.head), HEAD + (u > 0.9 ? PALM * 0.5 : FORE));
      need(torsoGap(p0, room, qi), u > 0.9 ? PALM * 0.6 : 0.012);
      if (room.solid) need(room.solid(p0), FORE * 0.8);
    }
    // Lengan atas terhadap dada: ke belakang, menyilang, dan ke atas ada batasnya.
    const d = p1.subVectors(e, shoulder).normalize().applyQuaternion(qi), x = d.x * sd, back = lerp(-0.82, -0.36, smoothstep(-0.95, -0.1, d.y)), cross = d.z > 0 ? -0.12 - 0.5 * smoothstep(0.1, 0.7, d.z) : -0.08;
    if (d.z < back) bad += ((back - d.z) * 24) ** 2;
    if (x < cross) bad += ((cross - x) * 24) ** 2;
    return bad;
  };
  const frame = () => {
    axis.subVectors(hand, shoulder);
    const d = clamp(axis.length(), least, (l1 + l2) * 0.9995);
    axis.normalize();
    along = clamp((l1 * l1 + d * d - l2 * l2) / (2 * d), -l1, l1);
    off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    side0.copy(pole).addScaledVector(axis, -pole.dot(axis));
    if (side0.lengthSq() < 1e-6) side0.set(0, 0, -1).applyQuaternion(room.chestQ).addScaledVector(axis, -side0.dot(axis));
    side0.normalize();
    side1.crossVectors(axis, side0);
  };
  const price = (a: number) => wrong(a) + 0.5 * (a / 1.5708) ** 2;
  /** Sudut siku terdekat yang bebas untuk letak tangan sekarang, diperhalus supaya jalurnya tidak meloncat antar frame. */
  let turn = 0;
  const solve = () => {
    settle();
    frame();
    turn = 0;
    if (wrong(0) < 0.01) return 0;
    let low = price(0);
    for (let k = 1; k <= 18; k++) for (const s of [1, -1]) { const a = s * k * 10 * DEG, c = price(a); if (c < low - 1e-6) { low = c; turn = a; } }
    let a = turn - 10 * DEG, b = turn + 10 * DEG;
    for (let k = 0; k < 14; k++) { const m = a + (b - a) / 3, n = b - (b - a) / 3; if (price(m) < price(n)) b = n; else a = m; }
    turn = (a + b) / 2;
    return wrong(turn);
  };
  if (solve() >= 0.6) {
    // Tidak ada jalan ke sana: kepala lebih lebar dari bahu, jadi sisi seberangnya memang di luar jangkauan. Tangannya bergeser di
    // permukaan kepala (atau menjauhi badan) ke sisi lengannya sendiri, sependek mungkin sampai kedua ruasnya bebas.
    asked.copy(hand);
    own.set(sd * 0.94, 0.12, 0.32).normalize().applyQuaternion(room.chestQ);
    const far = asked.distanceTo(room.head), near = far < 0.46, start = push.subVectors(asked, room.head).multiplyScalar(1 / Math.max(1e-4, far)).clone(), wide = Math.acos(clamp(start.dot(own), -1, 1)), swing0 = Math.sin(wide);
    const slide = (f: number) => {
      if (!near) return hand.copy(asked).addScaledVector(own, 0.34 * f);
      if (swing0 < 1e-3) return hand.copy(room.head).addScaledVector(own, far + 0.1 * f);
      return hand.copy(room.head).addScaledVector(start, (Math.sin((1 - f) * wide) / swing0) * far).addScaledVector(own, (Math.sin(f * wide) / swing0) * far);
    };
    let blocked = 0, open = 1, least = Infinity, best = 1;
    for (let k = 1; k <= 8; k++) { const f = k / 8; slide(f); const c = solve(); if (c < least) { least = c; best = f; } if (c < 0.6) { open = f; break; } blocked = f; }
    if (least < 0.6) { for (let k = 0; k < 5; k++) { const f = (blocked + open) / 2; slide(f); if (solve() < 0.6) open = f; else blocked = f; } best = open; }
    slide(best);
    solve();
  }
  if (bow) pole.copy(bow.side).applyQuaternion(carry.setFromUnitVectors(bow.axis, axis));
  else if (turn) pole.copy(swing(turn));
  return turn;
}
const asked = new T.Vector3(), own = new T.Vector3(), carry = new T.Quaternion();

/* ───────── Pemeriksaan ───────── */

/** Ruas badan untuk diperiksa terhadap benda padat dan kepalanya sendiri: [nama, dari, ke, jari-jari]. */
export type Bone = [name: string, a: T.Vector3, b: T.Vector3, r: number];
/** Seberapa dalam ruas ini masuk ke benda itu, meter. */
export function depth([, a, b, r]: Bone, solid: Solid) {
  const mid = p0.addVectors(a, b).multiplyScalar(0.5), len = a.distanceTo(b);
  if (mid.distanceTo(solid.near) > solid.reach + len / 2 + r) return 0;
  let in_ = 0;
  for (let i = 0, n = Math.max(1, Math.ceil(len / 0.05)); i <= n; i++) in_ = Math.max(in_, r - solid.gap(p1.lerpVectors(a, b, i / n)));
  return in_;
}
