/**
 * s01Cameras.ts — Sinematografi DEAD EYE · Ep 1 · S01 "Bukan di Sini" (mengikuti skill `shot-rule`).
 *
 * Sisi toko untuk Cole/Benny, arah pandang ke bangku untuk reveal Walt.
 * Single mengikuti tinggi mata/topi. Insert dan high angle membidik titik aksi.
 * Kuda bergerak ke barat. Single mengikuti rig, shot rombongan memakai titik
 * tengah penunggang dari simulasi (s01Track.json, satu sampel tiap empat frame).
 * Rekam ulang track jika blocking, rute, atau waktu adegan berubah.
 */
import type { SceneBuilder, ShotSpec, TK } from '../filmKit';
import type { DeCastId } from './cast';
import TRACK from './s01Track.json';

export interface LineEv {
  id: DeCastId;
  t: number;
  end: number;
}
export interface S01Marks {
  tDrop: number;
  tWalkFeed: number;
  tWake: number;
  tW: number;
  tA: number;
  tC: number;
  tBM: number;
  tDep: number;
  tRace: number;
  tEnd: number;
}
type V3 = [number, number, number];

/* ═════════ data posisi tokoh (rekaman simulasi) ═════════ */
const TR = TRACK as unknown as { step: number; data: Record<string, Array<[number, number, number, number] | null>> };
type Lead = 'benny' | 'cole' | 'abe' | 'walt';
type Who = Lead | `${Lead}H`;
/** posisi pijakan [x, y, z] tokoh pada detik t (interpolasi linear antar sampel) */
function pos(id: Who, t: number): V3 {
  const arr = TR.data[id];
  const k = (t * 24) / TR.step;
  const i = Math.max(0, Math.min(arr.length - 2, Math.floor(k)));
  const a = arr[i] ?? arr[i + 1]!;
  const b = arr[i + 1] ?? a;
  const u = Math.max(0, Math.min(1, k - i));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
/** tinggi mata di atas pijakan menurut sikap tubuh */
const EYE = { stand: 1.52, seat: 1.0, squat: 1.05, ride: 1.53 } as const;
type Stance = keyof typeof EYE;
const head = (id: Who, t: number, st: Stance): V3 => {
  const p = pos(id, t);
  return [p[0], p[1] + EYE[st], p[2]];
};

/* ═════════ optik ═════════ */
const ASPECT = 2.39;
const tanV = (f: number) => 12 / f; // sensor 24 mm (fovFromFocal)
/** tinggi bingkai (m) di bidang subjek untuk tiap ukuran shot */
const SIZE = { CU: 0.69, MCU: 0.89, MS: 1.25, MWS: 1.85, FS: 3.15, WS: 5.3 } as const;
/** tinggi puncak topi di atas mata (m) */
const HAT = 0.34;
/**
 * Kamera LEVEL (pitch 0): posisi vertikal subjek diatur dengan TINGGI kamera, bukan memiringkan kamera.
 * Mata sebisa mungkin di sepertiga atas, tetapi puncak topi tidak boleh terpotong (margin 8% bingkai).
 */
const levelH = (eyeY: number, frameH: number, hatTop = eyeY + HAT) => Math.max(eyeY - frameH / 6, hatTop + 0.08 * frameH - frameH / 2);
type Size = keyof typeof SIZE;
const distFor = (size: Size, f: number) => SIZE[size] / (2 * tanV(f));
const F_CU = 4.5; // dialog: latar blur tipis
const F_TWO = 8;
const F_DEEP = 11;
const D2R = Math.PI / 180;

/** azimut dunia (derajat; 0 = +z, 90 = +x) dari a ke b */
const azTo = (a: V3, b: V3) => Math.atan2(b[0] - a[0], b[2] - a[2]) / D2R;
/** posisi kamera: dari kepala subjek, pada azimut `az`, sejauh `d`, setinggi `h` (absolut) */
const camAt = (hd: V3, az: number, d: number, h: number): V3 => [hd[0] + Math.sin(az * D2R) * d, h, hd[2] + Math.cos(az * D2R) * d];
/**
 * Azimut kamera di SISI garis aksi yang dipilih: dari subjek, menyimpang `off`° dari arah ke lawan bicara,
 * dipilih yang berada di sisi `side` (vektor dunia xz).
 */
function sideAz(subj: V3, other: V3, off: number, side: [number, number]) {
  const base = azTo(subj, other);
  const a1 = base + off;
  const a2 = base - off;
  const s1 = Math.sin(a1 * D2R) * side[0] + Math.cos(a1 * D2R) * side[1];
  const s2 = Math.sin(a2 * D2R) * side[0] + Math.cos(a2 * D2R) * side[1];
  return s1 >= s2 ? a1 : a2;
}

/**
 * Titik bidik untuk komposisi: subjek di sepertiga yang memberi ruang ke arah pandang/gerak (`gaze` = titik yang
 * dilihat/dituju). Tinggi titik bidik berasal dari komposisi vertikal pemanggil.
 */
function compose(eye: V3, hd: V3, f: number, gaze: V3 | null): V3 {
  const dx = hd[0] - eye[0];
  const dz = hd[2] - eye[2];
  const yaw0 = Math.atan2(dx, dz);
  let p = 0;
  if (gaze) {
    const fl = Math.hypot(dx, dz) || 1;
    const Fx = dx / fl;
    const Fz = dz / fl;
    const gx = gaze[0] - hd[0];
    const gz = gaze[2] - hd[2];
    const s = gx * -Fz + gz * Fx; // komponen arah pandang terhadap kanan-layar
    const gl = Math.hypot(gx, gz) || 1;
    p = Math.abs(s / gl) < 0.18 ? 0 : s > 0 ? -1 : 1; // memandang ke kanan layar → subjek di sepertiga kiri
  }
  // Leave room for a glance without pushing a close-up against the edge.
  const yaw = yaw0 + p * Math.atan(tanV(f) * ASPECT * 0.26);
  const range = Math.hypot(dx, dz);
  return [eye[0] + Math.sin(yaw) * range, hd[1], eye[2] + Math.cos(yaw) * range];
}

/** heading badan (derajat, konvensi azimut) tokoh pada detik t */
function hdg(id: Who, t: number): number {
  const arr = TR.data[id];
  const i = Math.max(0, Math.min(arr.length - 1, Math.round((t * 24) / TR.step)));
  return (arr[i] ?? arr[Math.max(0, i - 1)])![3];
}
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
/** arah WAJAH: badan + toleh ke lawan bicara (rig menoleh ±65% dari sudut, maks 75°) atau toleh eksplisit */
function faceAz(who: Who, t: number, addr: V3 | null, headTurn?: number) {
  const h = hdg(who, t);
  if (headTurn !== undefined) return h + headTurn;
  if (!addr) return h;
  const p = pos(who, t);
  const rel = Math.max(-75, Math.min(75, wrap(azTo(p, addr) - h)));
  return h + rel * 0.65;
}
const MAIN: Who[] = ['benny', 'cole', 'abe', 'walt'];
const HORSES: Who[] = ['bennyH', 'coleH', 'abeH', 'waltH'];
/** jarak terdekat dua segmen 3D */
function segDist(p1: V3, q1: V3, p2: V3, q2: V3) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2];
  const e = d2[0] * d2[0] + d2[1] * d2[1] + d2[2] * d2[2];
  const f = d2[0] * r[0] + d2[1] * r[1] + d2[2] * r[2];
  const c = d1[0] * r[0] + d1[1] * r[1] + d1[2] * r[2];
  const bb = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
  const den = a * e - bb * bb;
  let sN = den > 1e-9 ? Math.max(0, Math.min(1, (bb * f - c * e) / den)) : 0;
  let tN = (bb * sN + f) / e;
  if (tN < 0) {
    tN = 0;
    sN = Math.max(0, Math.min(1, -c / a));
  } else if (tN > 1) {
    tN = 1;
    sN = Math.max(0, Math.min(1, (bb - c) / a));
  }
  const dx = r[0] + d1[0] * sN - d2[0] * tN;
  const dy = r[1] + d1[1] * sN - d2[1] * tN;
  const dz = r[2] + d1[2] * sN - d2[2] * tN;
  return Math.hypot(dx, dy, dz);
}
/** apakah garis pandang kamera→kepala subjek terhalang tokoh lain / kuda / palang (lawan bicara boleh di tepi = OTS) */
function blocked(eye: V3, hd: V3, t: number, subj: Who, addr: Who | null) {
  // potong 0.25 m terakhir dekat kepala subjek (badannya sendiri tidak dihitung)
  const L = Math.hypot(hd[0] - eye[0], hd[1] - eye[1], hd[2] - eye[2]);
  const k = Math.max(0, (L - 0.25) / L);
  const end: V3 = [eye[0] + (hd[0] - eye[0]) * k, eye[1] + (hd[1] - eye[1]) * k, eye[2] + (hd[2] - eye[2]) * k];
  for (const w of MAIN) {
    if (w === subj) continue;
    const p = pos(w, t);
    const r = w === addr ? 0.1 : 0.27;
    if (segDist(eye, end, [p[0], p[1] + 0.3, p[2]], [p[0], p[1] + 1.78, p[2]]) < r) return true;
  }
  for (const h of HORSES) {
    const p = pos(h, t);
    if (p[1] > 0.3) continue;
    const a = hdg(h, t) * D2R;
    const fx = Math.sin(a);
    const fz = Math.cos(a);
    const at = (fwd: number, y: number): V3 => [p[0] + fx * fwd, p[1] + y, p[2] + fz * fwd];
    if (segDist(eye, end, at(-0.95, 1.15), at(0.6, 1.25)) < 0.42) return true; // badan
    if (segDist(eye, end, at(0.55, 1.35), at(1.65, 1.75)) < 0.28) return true; // leher & kepala
  }
  for (const [x0, x1] of [[921.3, 925.7], [927.3, 931.7]]) {
    if (segDist(eye, end, [x0, 1.12, 29.95], [x1, 1.12, 29.95]) < 0.08) return true; // palang tambat
  }
  return false;
}
/** kamera boleh berdiri di sini? (bukan di dalam dinding toko/bangunan trotoar selatan, bukan di bawah tanah) */
const okEye = (e: V3) => e[1] > 0.3 && !(e[0] > 905 && e[0] < 965 && e[2] > 33.55);
/** sisi garis aksi a→b tempat titik p berada (+1 / −1) */
const sideOf = (a: V3, bb: V3, p: V3) => Math.sign((bb[0] - a[0]) * (p[2] - a[2]) - (bb[2] - a[2]) * (p[0] - a[0])) || 1;

export function shootDE01S01(b: SceneBuilder, LN: LineEv[], m: S01Marks) {
  const ln = (i: number, id: DeCastId) => {
    const l = LN[i];
    if (!l || l.id !== id) throw new Error(`s01Cameras: baris #${i} seharusnya ${id}, dapat ${l?.id ?? '—'}`);
    return l;
  };
  /** cut sedikit sebelum suara masuk */
  const cutAt = (i: number, id: DeCastId) => ln(i, id).t - 0.2;
  const mid = (i: number, id: DeCastId) => (ln(i, id).t + ln(i, id).end) / 2;

  const shot = (t: number, label: string, focal: number, aperture: number, keys: TK[], extra: Partial<ShotSpec> = {}) =>
    b.shot(t, { label, focal, aperture, keys, ...extra });
  /** kamera STATIS: mata & titik bidik dunia tetap */
  const still = (t: number, label: string, f: number, fstop: number, eye: V3, target: V3, extra: Partial<ShotSpec> = {}) =>
    shot(t, label, f, fstop, [{ at: t, mode: 'point', eye, target }], extra);

  /* ───────── solver sudut kamera ───────── */
  /**
   * Cari posisi kamera untuk SINGLE: wajah subjek terlihat (±55° dari arah wajah, target `want`°), di sisi garis aksi
   * yang sama dengan `sideRef`, tidak terhalang tokoh/kuda/palang, dan tidak menembus bangunan. Reverse yang berulang memakai setup yang konsisten. Bila tidak ada, syarat dilonggarkan bertahap (sisi → sudut wajah).
   */
  const solve = (who: Who, st: Stance, tf: number, addrWho: Who | null, addrPt: V3 | null, sideRef: V3 | null, size: Size, f: number, want: number, headTurn?: number) => {
    const hd = head(who, tf, st);
    const subj = pos(who, tf);
    const fa = faceAz(who, tf, addrPt, headTurn);
    const d = distFor(size, f);
    const wantSide = sideRef && addrPt ? sideOf(subj, addrPt, sideRef) : 0;
    for (let pass = 0; pass < 3; pass++) {
      let best: { az: number; eye: V3; sc: number } | null = null;
      for (let az = 0; az < 360; az += 4) {
        const eye = camAt(hd, az, d, levelH(hd[1], SIZE[size]));
        if (!okEye(eye)) continue;
        const fAng = Math.abs(wrap(az - fa));
        if (fAng > (pass < 2 ? 55 : 75)) continue;
        if (pass === 0 && wantSide && sideOf(subj, addrPt!, eye) !== wantSide) continue;
        if (blocked(eye, hd, tf, who, addrWho)) continue;
        const sc = Math.abs(fAng - want);
        if (!best || sc < best.sc) best = { az, eye, sc };
      }
      if (best) {
        return { eye: best.eye, hd };
      }
    }
    // tidak ada yang lolos: tepat di depan wajah
    const eye = camAt(hd, fa, d, levelH(hd[1], SIZE[size]));
    return { eye, hd };
  };
  /**
   * SINGLE statis via solver. `addr` = lawan bicara (untuk eyeline, looking room & sisi garis aksi).
   * `want` = sudut kamera dari arah wajah (25 ≈ 3/4 dekat frontal, 40 ≈ 3/4).
   */
  const auto = (
    t: number,
    label: string,
    who: Who,
    st: Stance,
    tf: number,
    addr: Who | null,
    addrSt: Stance,
    sideRef: V3 | null,
    size: Size,
    f: number,
    o: { want?: number; fstop?: number; headTurn?: number; gaze?: V3 } = {},
  ) => {
    const addrPt = addr ? head(addr, tf, addrSt) : null;
    const { eye, hd } = solve(who, st, tf, addr, addrPt, sideRef, size, f, o.want ?? 28, o.headTurn);
    still(t, label, f, o.fstop ?? F_CU, eye, compose(eye, [hd[0], eye[1], hd[2]], f, o.gaze ?? addrPt));
  };
  /**
   * TWO-SHOT statis: tegak lurus garis aksi di sisi `sideRef`, digeser sampai kedua kepala tidak terhalang.
   */
  const two = (t: number, label: string, a: Who, aSt: Stance, c: Who, cSt: Stance, tf: number, sideRef: V3, f = 40) => {
    const ha = head(a, tf, aSt);
    const hc = head(c, tf, cSt);
    const mp: V3 = [(ha[0] + hc[0]) / 2, (ha[1] + hc[1]) / 2, (ha[2] + hc[2]) / 2];
    const span = Math.hypot(hc[0] - ha[0], hc[2] - ha[2]) + 1.3;
    const frameH = Math.max(1.45, span / ASPECT, Math.abs(hc[1] - ha[1]) + 1.05);
    const base = sideAz(mp, hc, 90, [sideRef[0] - mp[0], sideRef[2] - mp[2]]);
    const cy = levelH(mp[1], frameH, Math.max(ha[1], hc[1]) + HAT);
    // A shorter lens keeps both heads in frame on the narrow sidewalk.
    for (const focal of [f, 32, 26, 22]) {
      for (const off of [0, 15, -15, 30, -30, 45, -45]) {
        const eye = camAt(mp, base + off, frameH / (2 * tanV(focal)), cy);
        if (!okEye(eye) || blocked(eye, ha, tf, a, c) || blocked(eye, hc, tf, c, a)) continue;
        still(t, label, focal, F_TWO, eye, [mp[0], cy, mp[2]]);
        return;
      }
    }
    const eye = camAt(mp, base, frameH / (2 * tanV(22)), cy);
    still(t, label, 22, F_TWO, eye, [mp[0], cy, mp[2]]);
  };
  /** PAN (subjek berpindah dalam shot): mata tetap, bidikan mengikuti kepala dengan stabilizer */
  const pan = (t: number, label: string, who: DeCastId, eye: V3, f: number, fstop: number) =>
    shot(t, label, f, fstop, [{ at: t, mode: 'look', actor: who, eye, bone: 'head', aim: [0, 0, 0], smooth: 0.45 }]);
  /**
   * FOLLOW berkuda (arah tempuh −x): stabilizer & time offset. `azRel` dari arah depan rider (0 depan, +90 sisi +z,
   * −90 sisi −z, 180 belakang). Bidikan dikomposisi: lead room ke arah tempuh / pandang, mata di sepertiga atas.
   */
  const ride = (
    t: number,
    label: string,
    who: Lead,
    azRel: number,
    size: Size,
    f: number,
    o: { h?: number; lag?: number; smooth?: number; shake?: number; hz?: number; fstop?: number; gazeAt?: V3 } = {},
  ) => {
    const azW = -90 + azRel;
    const d = distFor(size, f);
    // pijakan rider ≈ 0.52 m di atas tanah: tanah = −0.52, puncak topi = EYE.ride + HAT
    const horseShot = size === 'MWS' || size === 'FS' || size === 'WS';
    const hRel = o.h ?? (horseShot ? (-0.52 + EYE.ride + HAT) / 2 : levelH(EYE.ride, SIZE[size]));
    const off: V3 = [Math.sin(azW * D2R) * d, hRel, Math.cos(azW * D2R) * d];
    const hd: V3 = [0, EYE.ride, 0];
    const gaze = o.gazeAt ?? ([-12, EYE.ride, 0] as V3);
    const centerY = horseShot ? (-0.52 + EYE.ride + HAT) / 2 : levelH(hd[1], SIZE[size]);
    const tgt = compose(off, [0, centerY, 0], f, gaze);
    const aim: V3 = [tgt[0], tgt[1] - 1.53, tgt[2]];
    shot(
      t,
      label,
      f,
      o.fstop ?? F_CU,
      [{ at: t, mode: 'follow', actor: who, offset: off, bone: 'head', aim, smooth: o.smooth ?? 0.55, lag: o.lag ?? 0.25 }],
      o.shake ? { shake: o.shake, shakeFreq: o.hz ?? 6 } : {},
    );
  };

  // A group shot rides with the midpoint of the actual riders. A wide lens can stay
  // inside the truss on the bridge. On the open road the camera can stand further back.
  const group = (t: number, end: number, label: string, people: Lead[], offset: V3, focal: number) => {
    const keys: TK[] = [];
    const sample = (at: number) => {
      const pts = people.map(id => head(id, at, 'ride'));
      const mean = (axis: 0 | 1 | 2) => pts.reduce((sum, pt) => sum + pt[axis], 0) / pts.length;
      const center: V3 = [mean(0), mean(1) - 0.7, mean(2)];
      const eye: V3 = [center[0] + offset[0], center[1] + offset[1], center[2] + offset[2]];
      keys.push({ at, mode: 'point', eye, target: center, curve: 'linear' });
    };
    for (let at = t; at < end - 0.1; at += 0.5) sample(at);
    sample(end);
    shot(t, label, focal, F_DEEP, keys);
  };

  const SHOP: V3 = [923.4, 0, 33.3];
  const STREET: V3 = [927, 0, 27];
  const easy = { smooth: 0.26, lag: 0.07 };
  const fast = { smooth: 0.16, lag: 0.035, shake: 0.055, hz: 7 };
  const bridge = { smooth: 0.22, lag: 0.05 };

  // First the gate, then Cole's glance, then the answer. Keep Benny's manual near-side setup.
  shot(0, 'Gapura Belle Rive · masuk kota', 40, F_DEEP, [
    { at: 0, mode: 'point', eye: [866, 2.5, 21.3], target: [900, 3.0, 22.6], curve: 'sineInOut' },
    { at: 2.65, mode: 'point', eye: [868.2, 2.45, 21.5], target: [900, 2.9, 22.7], curve: 'sineInOut' },
  ]);
  still(2.65, 'Cole melihat kaki Benny · two-shot', 35, F_TWO, [923.9, 1.4, 33.45], [923.4, 1.34, 31.2]);
  still(cutAt(1, 'benny'), 'Benny · “Investasi.”', 50, 2.8, [924.19, 1.12, 32.62], [922.83, 1.12, 31.13]);
  still(cutAt(2, 'cole'), 'Cole menunggu penjelasan', 75, F_CU, [922.07, 1.72, 33.11], [923.79, 1.69, 30.62]);
  const story = ln(3, 'benny');
  still(story.t + 0.65, 'Benny mengingat awak kapal', 55, 5.6, [924.27, 1.25, 33.43], [922.76, 1.24, 31.31]);
  auto(story.t + 4.7, 'Cole berhenti makan', 'cole', 'stand', story.t + 5.4, 'benny', 'seat', SHOP, 'MCU', 75);
  two(story.end - 2.5, 'Benny mengaku menukar sepatu', 'benny', 'seat', 'cole', 'stand', story.end, SHOP, 38);
  {
    const t = ln(4, 'cole').t + 0.7;
    const bp = pos('benny', t);
    const a = hdg('benny', t) * D2R;
    const feet: V3 = [bp[0] + Math.sin(a) * 0.28, bp[1] + 0.12, bp[2] + Math.cos(a) * 0.28];
    still(t, 'Insert · sepatu yang hilang', 55, 6.3, [bp[0] + 1.0, 0.53, bp[2] + 0.95], feet);
  }
  two(ln(5, 'benny').t - 0.65, 'Benny bangkit membela ceritanya', 'benny', 'stand', 'cole', 'stand', ln(5, 'benny').t + 2.1, SHOP, 35);
  auto(ln(5, 'benny').t + 2.7, 'Benny menahan koin · Dead Eye asli', 'benny', 'stand', mid(5, 'benny'), 'cole', 'stand', SHOP, 'MCU', 75);
  auto(cutAt(6, 'cole'), 'Cole menguji cerita', 'cole', 'stand', mid(6, 'cole'), 'benny', 'stand', SHOP, 'MCU', 75);
  two(ln(7, 'benny').t + 0.7, 'Benny mempersempit jarak', 'benny', 'stand', 'cole', 'stand', mid(7, 'benny'), SHOP, 38);
  auto(ln(7, 'benny').t + 5.2, 'Benny · sampai mati', 'benny', 'stand', ln(7, 'benny').end - 0.8, 'cole', 'stand', SHOP, 'CU', 75);
  auto(cutAt(8, 'cole'), 'Cole membalik pertanyaan', 'cole', 'stand', mid(8, 'cole'), 'benny', 'stand', SHOP, 'MCU', 75);
  two(ln(8, 'cole').t + 4.4, 'Benny mundur selangkah', 'benny', 'stand', 'cole', 'stand', ln(8, 'cole').end, SHOP, 35);
  auto(ln(9, 'benny').t + 0.85, 'Benny mencoba meyakinkan Cole', 'benny', 'stand', mid(9, 'benny'), 'cole', 'stand', SHOP, 'MCU', 75);
  {
    const l = ln(10, 'cole');
    pan(l.t - 0.3, 'Cole berjalan meninggalkan adu muka', 'cole', [927.3, 1.68, 33.45], 47, F_TWO);
  }
  two(cutAt(11, 'benny'), 'Benny kembali ke peti', 'benny', 'seat', 'cole', 'stand', ln(11, 'benny').end, SHOP, 35);
  still(m.tDrop - 0.5, 'Benny kehilangan pegangan koin', 42, F_TWO, [924.19, 1.05, 32.62], [922.7, 0.9, 31.38]);
  still(m.tWalkFeed + 0.25, 'Cole membawakan apel ke kuda Abe', 32, F_TWO, [926.5, 1.67, 33.45], [927.8, 1.28, 29.7]);
  auto(ln(12, 'abe').t + 1.0, 'Abe berhenti menyikat', 'abe', 'stand', mid(12, 'abe'), 'cole', 'stand', STREET, 'MS', 55);
  two(cutAt(13, 'cole') + 0.9, 'Cole kembali menagih petunjuk', 'benny', 'seat', 'cole', 'stand', ln(13, 'cole').end, SHOP, 35);
  auto(cutAt(14, 'benny'), 'Benny menyebut Pinecrest', 'benny', 'seat', mid(14, 'benny'), 'cole', 'stand', SHOP, 'MCU', 65);
  auto(cutAt(15, 'cole'), 'Cole mengira Benny ditipu', 'cole', 'stand', mid(15, 'cole'), 'benny', 'seat', SHOP, 'MCU', 75);
  auto(ln(16, 'benny').t + 0.9, 'Benny membuka petunjuk kedua', 'benny', 'seat', mid(16, 'benny'), 'cole', 'stand', SHOP, 'MCU', 65);
  two(ln(17, 'cole').t - 1.1, 'Cole jongkok untuk berpikir bersama Benny', 'benny', 'seat', 'cole', 'squat', mid(17, 'cole'), SHOP, 38);
  {
    const l = ln(19, 'cole');
    const gaze = head('benny', l.t, 'seat');
    const { eye, hd } = solve('cole', 'squat', l.t, 'benny', gaze, SHOP, 'MS', 60, 28);
    const end: V3 = [hd[0] + (eye[0] - hd[0]) * 0.8, eye[1], hd[2] + (eye[2] - hd[2]) * 0.8];
    const center: V3 = [hd[0], eye[1], hd[2]];
    shot(l.t - 0.12, 'Cole menemukan jawaban · dolly mendekat', 60, 5.6, [
      { at: l.t - 0.12, mode: 'point', eye, target: compose(eye, center, 60, gaze), curve: 'sineInOut' },
      { at: l.end, mode: 'point', eye: end, target: compose(end, center, 60, gaze), curve: 'sineInOut' },
    ]);
  }
  auto(cutAt(20, 'abe'), 'Abe menyahut dari kaki kuda', 'abe', 'squat', mid(20, 'abe'), null, 'stand', null, 'MS', 55);
  two(cutAt(21, 'cole'), 'Cole bangkit · Benny salah tangkap', 'benny', 'seat', 'cole', 'stand', mid(22, 'benny'), SHOP, 35);
  auto(cutAt(23, 'cole'), 'Cole butuh orang setempat', 'cole', 'stand', mid(23, 'cole'), 'benny', 'seat', SHOP, 'MCU', 75);

  // Let Walt interrupt from outside the frame. The eyes in the two-shot motivate the reveal.
  const wake = ln(24, 'walt');
  two(m.tWake - 0.3, 'Suara dari bangku · Cole dan Benny menoleh', 'benny', 'seat', 'cole', 'stand', wake.t, SHOP, 35);
  auto(wake.t + 1.1, 'Walt membuka mata', 'walt', 'seat', wake.t + 1.7, 'benny', 'seat', STREET, 'MCU', 70, { headTurn: 55 });
  auto(ln(25, 'benny').t + 0.2, 'Benny · dari tadi dengar?', 'benny', 'seat', mid(25, 'benny'), 'walt', 'seat', STREET, 'MS', 55);
  still(cutAt(26, 'walt'), 'Walt bangkit lalu mendekat', 31, F_TWO, [925.0, 1.78, 32.95], [929.3, 1.17, 32.1]);
  auto(cutAt(27, 'walt'), 'Walt menawarkan jalan masuk', 'walt', 'stand', mid(27, 'walt'), 'cole', 'stand', STREET, 'MCU', 70);
  auto(cutAt(28, 'cole'), 'Cole akhirnya percaya', 'cole', 'stand', mid(28, 'cole'), 'walt', 'stand', STREET, 'MCU', 70);
  const leave = ln(29, 'walt');
  auto(leave.t - 0.1, 'Walt · bukan di sini', 'walt', 'stand', leave.t + 0.8, 'cole', 'stand', STREET, 'MCU', 70);
  still(leave.t + 2.0, 'Walt memberi isyarat berangkat', 30, F_TWO, [933.4, 1.8, 33.42], [929.6, 1.15, 30.5]);
  pan(leave.t + 5.9, 'Walt menuju tali tambat', 'walt', [933.8, 1.8, 31.9], 48, F_TWO);
  auto(cutAt(30, 'abe'), 'Abe menghitung jauhnya perjalanan', 'abe', 'stand', mid(30, 'abe'), 'walt', 'stand', null, 'MS', 55);
  still(cutAt(31, 'walt'), 'Jawaban Walt · empat kuda di palang', 34, F_DEEP, [926.4, 2.7, 20.4], [927.0, 1.3, 29.4]);
  still(m.tA + 3.6, 'Abe dan Cole menyusul naik', 32, F_TWO, [927.0, 1.7, 25.4], [926.95, 1.26, 28.7]);
  still(m.tBM - 1.35, 'Benny mencari sanggurdi dengan kaki telanjang', 36, F_TWO, [924.3, 1.45, 26.1], [922.4, 1.15, 28.65]);
  auto(cutAt(32, 'benny'), 'Benny merasakan dinginnya sanggurdi', 'benny', 'ride', ln(32, 'benny').t + 0.4, null, 'stand', null, 'MS', 55);
  still(m.tBM + 3.2, 'Empat kuda berputar dari palang', 33, F_DEEP, [914.5, 2.8, 18.8], [921.5, 1.5, 25.0]);

  group(m.tDep + 0.1, ln(35, 'walt').t, 'Keluar kota · Cole sejajar Walt', ['cole', 'walt'], [-7.5, 1.25, 3.1], 41);
  ride(cutAt(35, 'walt'), 'Walt bercerita tentang Ezra', 'walt', 12, 'MS', 62, easy);
  ride(cutAt(36, 'benny'), 'Benny ingin tahu', 'benny', 18, 'MS', 60, easy);
  ride(ln(37, 'walt').t + 0.3, 'Walt menjelaskan kaki Ezra', 'walt', 20, 'MCU', 70, easy);
  ride(ln(38, 'benny').t - 0.3, 'Benny menunduk · Oh', 'benny', 21, 'MCU', 70, easy);
  group(ln(39, 'cole').t + 0.35, ln(41, 'benny').t, 'Cole dan Walt menyimpulkan petunjuk', ['cole', 'walt'], [-7.2, 0.85, 1.8], 46);
  group(ln(41, 'benny').t - 0.1, ln(43, 'benny').t, 'Benny pelan-pelan melewati Cole', ['cole', 'benny'], [-6.0, 2.1, 8.5], 34);
  ride(m.tRace - 0.15, 'Benny mencuri start · derap penuh', 'benny', 68, 'FS', 43, fast);
  ride(cutAt(44, 'cole'), 'Cole sadar ditinggal', 'cole', 22, 'MS', 60, fast);
  ride(ln(45, 'abe').t + 0.25, 'Abe masih mengomel', 'abe', 18, 'MS', 58, easy);
  ride(ln(46, 'benny').t + 0.2, 'Benny memasang taruhan', 'benny', 25, 'MS', 58, fast);
  group(ln(46, 'benny').end + 0.1, m.tRace + 18.8, 'Jarak pemimpin dan pengejar', ['cole', 'benny'], [-9, 5, 21], 29);
  ride(m.tRace + 18.8, 'Abe mulai menyusul', 'abe', 62, 'FS', 38, { ...fast, h: 0.18 });
  ride(cutAt(47, 'abe'), 'Abe memanggil Benny', 'abe', 24, 'MS', 60, fast);
  ride(cutAt(48, 'benny'), 'Benny melirik ke belakang dan ke bawah', 'benny', 43, 'MS', 58, fast);
  group(ln(49, 'abe').t - 0.25, ln(50, 'benny').end + 1.1, 'Abe lewat saat Benny sibuk mencari', ['abe', 'benny'], [-14, 3.5, 19], 30);
  ride(ln(50, 'benny').end + 1.1, 'Walt menyusul Abe', 'walt', 54, 'FS', 38, fast);
  group(m.tRace + 36.5, m.tRace + 45.0, 'Walt merapat ke Cole', ['walt', 'cole'], [-10, 3.4, 14], 34);
  ride(m.tRace + 45.0, 'Jembatan muncul di depan rombongan', 'walt', 154, 'WS', 33, { ...fast, h: 2.4 });
  still(m.tRace + 50.1, 'Redrock · para penunggang mencapai jembatan', 33, F_DEEP, [168, 9.0, 46], [177, 3.1, 22.5]);

  ride(cutAt(51, 'benny'), 'Benny menggugat hasilnya', 'benny', -12, 'MS', 56, bridge);
  ride(cutAt(52, 'abe'), 'Abe mengembalikan tuduhan', 'abe', 18, 'MS', 56, bridge);
  group(ln(53, 'benny').t - 0.15, ln(55, 'benny').t, 'Cole ikut menagih alasan', ['cole', 'benny'], [-7.0, 0.55, -0.25], 40);
  ride(ln(55, 'benny').t + 0.15, 'Benny kehabisan alasan', 'benny', -17, 'MCU', 65, bridge);
  group(cutAt(56, 'walt'), ln(57, 'benny').t + 0.45, 'Walt bertanya · semua menunggu Benny', ['walt', 'abe', 'cole', 'benny'], [-9.4, 0.95, 0.25], 42);
  ride(ln(57, 'benny').t + 0.45, 'Benny menerima giliran jaga', 'benny', -18, 'MCU', 66, bridge);
  const tail = ln(57, 'benny').end;
  shot(tail, 'Berempat melanjutkan perjalanan · tarik mundur', 32, F_DEEP, [
    { at: tail, mode: 'follow', actor: 'abe', offset: [-8.2, 2.3, 2.9], bone: 'chest', aim: [0, -0.05, 0.6], smooth: 0.22, lag: 0.04, curve: 'sineInOut' },
    { at: m.tEnd, mode: 'follow', actor: 'abe', offset: [-14, 5.2, 6.0], bone: 'chest', aim: [0, -0.22, 0.6], smooth: 0.22, lag: 0.04, curve: 'sineInOut' },
  ]);
}
