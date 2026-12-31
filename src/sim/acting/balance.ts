/**
 * Keseimbangan: badan orang bergerak dulu, kakinya menyusul untuk menahannya. Mesin langkah Playtest dibuat untuk tombol, jadi
 * kakinya terangkat di detik yang sama dengan perintahnya dan badannya menyusul sampai di tempat. Di film itu terbaca salah.
 *
 * Di sini jejak kakinya tetap milik mesin langkah itu, sedangkan jalannya pinggul dihitung dari tumpuannya. Orang yang seimbang adalah
 * bandul terbalik di atas titik tumpunya, dan satu-satunya jalan yang tidak jatuh adalah titik tumpunya dihaluskan dengan jendela
 * `e^(−|t| √(g/h))`, ke depan dan ke belakang. Dari satu rumus itu datang semuanya: condong dan pindah berat sebelum kaki pertama
 * terangkat, bergoyang ke kaki tumpu, tertinggal di belakang kaki saat mengerem, dan tiba bersama langkah terakhirnya.
 */
import * as T from 'three';
import { clamp, lerp, smoothstep } from '../mathx';
import { DIM } from '../dims';
import { MIDFOOT } from './human';
import { BodyTake, type TakeFrame } from './take';

export interface BalanceOpts {
  /** Skala badannya. */
  scale: number;
  /** Frame ancang-ancang sebelum kaki pertama terangkat. */
  lead: number;
  /** Sudah bergerak sebelum frame pertamanya, dan masih bergerak sesudah frame terakhirnya. */
  rolling?: boolean; open?: boolean;
  /** Langkah penutupnya (`closeStep`), kalau ia berhenti: dari frame mana sampai frame mana. */
  closing?: { from: number; to: number };
  fps?: number;
}
type P2 = [number, number];
const LEG = (DIM.thigh + DIM.shin) * 0.997, G = 9.81;
export const copyFrame = (q: TakeFrame): TakeFrame => ({ ...q, pelvis: q.pelvis.clone(), torso: q.torso.clone(), head: q.head.clone(), axis: q.axis.clone(), knee: [q.knee[0].clone(), q.knee[1].clone()], ankle: [q.ankle[0].clone(), q.ankle[1].clone()], toe: [q.toe[0].clone(), q.toe[1].clone()], elbow: [q.elbow[0].clone(), q.elbow[1].clone()], hand: [q.hand[0].clone(), q.hand[1].clone()], foot: [...q.foot], down: [...q.down] });

/** Dihaluskan dengan jendela `e^(−|t|/tau)` ke dua arah. Di luar rekamannya: diam, atau terus melaju dengan laju ujungnya. */
function settle(p: P2[], tau: number, before: P2, after: P2): P2[] {
  const n = p.length, a = Math.exp(-1 / tau), M = Math.ceil(tau * 7), at = (i: number, k: 0 | 1) => (i < 0 ? p[0][k] + before[k] * i : i >= n ? p[n - 1][k] + after[k] * (i - n + 1) : p[i][k]), out: P2[] = p.map(() => [0, 0]);
  for (const k of [0, 1] as const) {
    let f = at(-M, k) - (before[k] * a) / (1 - a);
    for (let i = -M; i < n; i++) { f = a * f + (1 - a) * at(i, k); if (i >= 0) out[i][k] += f; }
    let b = at(n + M, k) + (after[k] * a) / (1 - a);
    for (let i = n + M; i >= 0; i--) { b = a * b + (1 - a) * at(i, k); if (i < n) out[i][k] = (out[i][k] + b - (1 - a) * p[i][k]) / (1 + a); }
  }
  return out;
}

/** Lutut dari pinggul ke mata kaki, menekuk ke arah `pole`. Semua terhadap pinggul, ukuran badan 1. */
export function kneeOf(hip: T.Vector3, ankle: T.Vector3, pole: T.Vector3) {
  const d = ankle.clone().sub(hip), L = Math.min(d.length(), LEG), a = (DIM.thigh * DIM.thigh - DIM.shin * DIM.shin + L * L) / (2 * L), h = Math.sqrt(Math.max(0, DIM.thigh * DIM.thigh - a * a));
  d.normalize();
  const side = pole.clone().addScaledVector(d, -pole.dot(d));
  if (side.lengthSq() < 1e-8) side.set(0, 0, 1);
  return hip.clone().addScaledVector(d, a).addScaledVector(side.normalize(), h);
}

/**
 * Langkah penutup orang yang berhenti itu seperti langkah biasa yang pendek: kaki belakangnya merapat selagi badannya masih datang. Mesin
 * langkah menutupnya terlalu cepat (badannya menyusul sesudah kakinya diam) atau menyeretnya hampir satu detik.
 */
export function closeStep(raw: TakeFrame[], s: number, fps: number): { raw: TakeFrame[]; from: number; to: number; side: 0 | 1 } | null {
  const at = raw.map((q) => q.ankle.map((a) => a.clone().multiplyScalar(s).add(q.pelvis))), step = (i: number, k: 0 | 1) => (i > 0 ? at[i][k].distanceTo(at[i - 1][k]) : 0), still = 0.0016 * s;
  // Ayunan terakhir yang sungguh berpindah. Geseran beberapa milimeter sesudahnya bukan langkah.
  let side: 0 | 1 = 0, from = 0, end = 0;
  for (const k of [0, 1] as const) for (let i = raw.length - 1; i > 1 && end < i; i--) {
    if (step(i, k) < still) continue;
    let a = i, sum = 0;
    while (a > 1 && step(a, k) >= still) sum += step(a--, k);
    // Lebih jauh dari satu langkah: kaki ini tidak pernah benar-benar diam waktu menapak. Ayunannya mulai dari tapakan terakhirnya, bukan dari awal perjalanannya.
    if (sum > 2.2 * s) { let best = a, slow = Infinity; for (let b = i, far = 0; b > a && far < 2.2 * s; b--) { const d = step(b, k); far += d; if (far > 0.15 * s && d < slow) { slow = d; best = b; if (d < still * 4) break; } } sum -= Array.from({ length: best - a }, (_, m) => step(a + 1 + m, k)).reduce((p, q) => p + q, 0); a = best; }
    if (sum > 0.04 * s) { if (i > end) { side = k; from = a + 1; end = i; } break; }
    i = a;
  }
  if (end < 3) return null;
  const far = [0];
  for (let i = from; i <= end; i++) far.push(far[far.length - 1] + step(i, side));
  const all = far[far.length - 1], want = Math.round(clamp(all / (0.95 * s), 0.42, 0.56) * fps);
  const take = new BodyTake(0), out: TakeFrame[] = raw.slice(0, from);
  raw.forEach((q) => take.push(q));
  for (let i = 1, k = 0; i <= want; i++) {
    const d = all * smoothstep(0, 1, i / want);
    while (k < far.length - 2 && far[k + 1] < d) k++;
    out.push(copyFrame(take.at(from - 1 + k + clamp((d - far[k]) / Math.max(1e-6, far[k + 1] - far[k]), 0, 1))));
    out[out.length - 1].down[side] = i < want ? 0 : 1;
  }
  // Sesudah itu mesinnya masih merayap ke titik tujuannya. Orangnya sudah sampai.
  out.push(copyFrame(raw[raw.length - 1]));
  return { raw: out, from, to: from + want - 1, side };
}

/** Kerjakan satu rekaman: kembaliannya lebih panjang `lead` frame di depannya. */
export function balance(raw: TakeFrame[], o: BalanceOpts): TakeFrame[] {
  const fps = o.fps ?? 24, s = o.scale, closing = o.closing, D = o.rolling ? 0 : Math.max(0, Math.round(o.lead)), n = raw.length + D, src = (i: number) => raw[clamp(i - D, 0, raw.length - 1)];
  const tau = Math.sqrt((0.93 * s) / G) * fps, ankle = Array.from({ length: n }, (_, i) => [0, 1].map((k) => src(i).ankle[k].clone().multiplyScalar(s).add(src(i).pelvis))), planted: Array<[boolean, boolean]> = [];
  for (let i = 0; i < n; i++) {
    // Menapak = memang menumpu dan mata kakinya tidak sedang berpindah.
    const p0 = src(i - 1).pelvis, p1 = src(i + 1).pelvis, going = Math.hypot(p1.x - p0.x, p1.z - p0.z), still = (k: 0 | 1) => { const a = ankle[Math.max(0, i - 1)][k], b = ankle[Math.min(n - 1, i + 1)][k]; return Math.hypot(b.x - a.x, b.z - a.z) < Math.max(0.03 * s, going * 0.6); };
    planted.push([src(i).down[0] > 0.5 && still(0), src(i).down[1] > 0.5 && still(1)]);
  }
  // Berhenti: selagi kaki belakangnya merapat, beratnya ditahan di ujung kaki depannya, jadi badannya sudah tiba saat kaki itu menapak.
  const press = new Float32Array(n);
  const lift = closing ? closing.from + D : 0, shut = closing ? closing.to + D : 0;
  if (closing) for (let i = 0; i < n; i++) press[i] = smoothstep(lift - 7, lift, i) * (1 - smoothstep(shut - 1, shut + 6, i));
  const body: P2[] = Array.from({ length: n }, (_, i) => [src(i).pelvis.x, src(i).pelvis.z]), foot = (i: number, k: 0 | 1): P2 => {
    // Tumpuannya menggelinding dari tumit ke bola kaki mengikuti badannya.
    const a = ankle[i][k], q = src(i), dx = Math.sin(q.foot[k]), dz = Math.cos(q.foot[k]), c = lerp(clamp((body[i][0] - a.x) * dx + (body[i][1] - a.z) * dz + MIDFOOT * s, -0.01 * s, 0.13 * s), 0.14 * s, press[i]);
    return [a.x + dx * c, a.z + dz * c];
  };
  const p: P2[] = [];
  let last: P2 | null = null;
  const gaps: number[] = [];
  for (let i = 0; i < n; i++) {
    const [l, r] = planted[i], at: P2 | null = l && r ? [(foot(i, 0)[0] + foot(i, 1)[0]) / 2, (foot(i, 0)[1] + foot(i, 1)[1]) / 2] : l ? foot(i, 0) : r ? foot(i, 1) : null;
    p.push(at ?? [NaN, NaN]);
    if (!at) { gaps.push(i); continue; }
    if (gaps.length) { const from = last ?? at; gaps.forEach((g, m) => { const u = (m + 1) / (gaps.length + 1); p[g] = [lerp(from[0], at[0], u), lerp(from[1], at[1], u)]; }); gaps.length = 0; }
    last = at;
  }
  gaps.forEach((g) => { p[g] = last ?? body[g]; });
  // Laju di ujung rekaman yang terpotong selagi bergerak, dirata-rata sepanjang satu ayunan.
  const rate = (a: number, b: number): P2 => [(body[b][0] - body[a][0]) / Math.max(1, b - a), (body[b][1] - body[a][1]) / Math.max(1, b - a)], w = Math.min(n - 1, 12), before: P2 = o.rolling ? rate(0, w) : [0, 0], after: P2 = o.open ? rate(n - 1 - w, n - 1) : [0, 0];
  // Selisih tetap antara tumpuan dan badan di laju ajek milik gaya jalannya: dibiarkan. Yang dihitung ulang hanya berangkat, membelok, dan berhentinya.
  const speed = body.map((_, i) => Math.hypot(body[Math.min(n - 1, i + 1)][0] - body[Math.max(0, i - 1)][0], body[Math.min(n - 1, i + 1)][1] - body[Math.max(0, i - 1)][1]) / 2), top = Math.max(...speed), cruise = body.map((_, i) => i).filter((i) => speed[i] > top * 0.93);
  let ahead = 0;
  if (top > 0.02 * s && cruise.length > 10) for (const i of cruise) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = body[b][0] - body[a][0], dz = body[b][1] - body[a][1], L = Math.hypot(dx, dz) || 1; ahead += ((p[i][0] - body[i][0]) * dx + (p[i][1] - body[i][1]) * dz) / L / cruise.length; }
  const lean: P2[] = body.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = body[b][0] - body[a][0], dz = body[b][1] - body[a][1], L = Math.hypot(dx, dz), u = top > 0 ? clamp(L / (b - a) / top, 0, 1) : 0; return L > 1e-5 ? [(-ahead * u * dx) / L, (-ahead * u * dz) / L] : [0, 0]; });
  const path = settle(p.map((q, i): P2 => [q[0] + lean[i][0], q[1] + lean[i][1]]), tau, before, after);

  // Percepatan badannya jadi condongnya punggung.
  const acc: P2[] = path.map((_, i) => { const h = 2, a = path[Math.max(0, i - h)], b = path[i], c = path[Math.min(n - 1, i + h)]; return i < h && !o.rolling ? [((c[0] - b[0]) / h ** 2) * fps * fps * 0.5, ((c[1] - b[1]) / h ** 2) * fps * fps * 0.5] : i >= n - h || i < h ? [0, 0] : [((a[0] - 2 * b[0] + c[0]) / h ** 2) * fps * fps, ((a[1] - 2 * b[1] + c[1]) / h ** 2) * fps * fps]; });
  const tilt = settle(acc, fps * 0.09, [0, 0], [0, 0]);
  const out: TakeFrame[] = [], drop: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = copyFrame(src(i));
    q.pelvis.x = path[i][0]; q.pelvis.z = path[i][1];
    // Punggungnya berangkat bersama perintahnya, langkahnya menyusul.
    if (D) { const early = raw[clamp(Math.round(i - D * smoothstep(0, D * 3.5, i)), 0, raw.length - 1)]; q.torso.copy(early.torso); q.head.copy(early.head); }
    const ax = tilt[i][0] / s, az = tilt[i][1] / s, am = Math.hypot(ax, az), i0 = Math.max(0, i - 2), i1 = Math.min(n - 1, i + 2), ux = path[i1][0] - path[i0][0], uz = path[i1][1] - path[i0][1], far = Math.hypot(ux, uz) || 1;
    // Menikung selagi berlari: punggungnya ikut miring segaris dengan kakinya, tidak tegak di atas kaki yang terlempar ke samping.
    const side = Math.abs(ax * uz - az * ux) / far, turning = smoothstep(2.5, 5.5, side) * smoothstep(3, 5, ((far / Math.max(1, i1 - i0)) * fps) / s), th = Math.min(0.3 + 0.24 * turning, Math.atan(am / G) * (0.55 + 0.33 * turning * (am > 0 ? side / am : 0)));
    if (th > 1e-3) { const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(az / am, 0, -ax / am), th); q.torso.premultiply(turn); for (const k of [0, 1]) { q.elbow[k].applyQuaternion(turn); q.hand[k].applyQuaternion(turn); } }
    // Kaki tumpunya harus sampai: pinggulnya turun secukupnya.
    let need = 0;
    for (const k of [0, 1] as const) {
      if (!planted[i][k]) continue;
      const hip = q.axis.clone().multiplyScalar((k ? -1 : 1) * DIM.hipHalf * s).add(q.pelvis), a = ankle[i][k], flat = Math.hypot(a.x - hip.x, a.z - hip.z), most = Math.sqrt(Math.max(0.04, (LEG * s) ** 2 - flat ** 2));
      need = Math.max(need, hip.y - a.y - most);
    }
    drop.push(Math.min(need, 0.1 * s));
    out.push(q);
  }
  // Sesudah langkah terakhirnya ia berdiri: kedua lututnya lurus lagi bersama tapak itu, tidak setengah detik kemudian.
  // Yang berhenti sambil jongkok atau mengendap tetap serendah itu.
  const last0 = src(n - 1), tall = last0.pelvis.y - last0.floor > 0.86 * s;
  let reach = Infinity;
  const goal = out.map((q) => q.pelvis.y), rising = Math.max(0, lift - 1);
  if (closing && tall) for (let i = rising; i < n; i++) {
    const q = out[i];
    let full = Infinity;
    for (const k of [0, 1] as const) {
      if (!planted[i][k]) continue;
      const hip = q.axis.clone().multiplyScalar((k ? -1 : 1) * DIM.hipHalf * s).add(q.pelvis), a = ankle[i][k];
      full = Math.min(full, a.y + Math.sqrt(Math.max(0.04, (LEG * 0.998 * s) ** 2 - (a.x - hip.x) ** 2 - (a.z - hip.z) ** 2)));
    }
    if (full < Infinity) reach = full; else full = reach;
    // Tidak pernah lebih tinggi dari berdirinya sendiri, walau tumitnya terangkat selagi berputar.
    if (full < Infinity) goal[i] = lerp(q.pelvis.y, Math.max(q.pelvis.y, Math.min(full, last0.pelvis.y + 0.004 * s)), smoothstep(lift - 1, lift + 7, i));
  }
  if (closing && tall) for (let i = rising; i < n; i++) { let q = 0; for (let k = -3; k <= 3; k++) q += goal[clamp(i + k, 0, n - 1)]; out[i].pelvis.y = q / 7; }
  // Turunnya halus, tidak pernah kurang dari yang diperlukan.
  const R = 4, wide = drop.map((_, i) => { let m = 0; for (let k = -R; k <= R; k++) m = Math.max(m, drop[clamp(i + k, 0, n - 1)]); return m; }), soft = wide.map((_, i) => { let q = 0; for (let k = -R; k <= R; k++) q += wide[clamp(i + k, 0, n - 1)]; return q / (2 * R + 1); });
  for (let i = 0; i < n; i++) {
    const q = out[i], b = src(i);
    q.pelvis.y -= soft[i];
    for (const k of [0, 1] as const) {
      const hip = q.axis.clone().multiplyScalar((k ? -1 : 1) * DIM.hipHalf), pole = b.knee[k].clone().addScaledVector(b.ankle[k], -0.5).addScaledVector(b.axis, -0.5 * (k ? -1 : 1) * DIM.hipHalf);
      if (pole.lengthSq() < 0.0016) pole.addScaledVector(new T.Vector3(Math.sin(q.foot[k]), 0, Math.cos(q.foot[k])), 0.05);
      const a = ankle[i][k].clone().sub(q.pelvis).multiplyScalar(1 / s), far = a.distanceTo(hip);
      // Masih kurang panjang: tumitnya terangkat, bertumpu di bola kakinya.
      if (far > LEG) {
        if (planted[i][k]) { const toe = new T.Vector3(Math.sin(q.foot[k]), 0, Math.cos(q.foot[k])); for (let m = 0; m < 8 && a.distanceTo(hip) > LEG; m++) { const up = ((m + 1) / 8) * 0.95, L = DIM.footLen * 0.72; a.copy(ankle[i][k]).sub(q.pelvis).multiplyScalar(1 / s).addScaledVector(toe, L * (1 - Math.cos(up))).add(new T.Vector3(0, L * Math.sin(up), 0)); q.toe[k].copy(toe).multiplyScalar(Math.cos(up)).setY(-Math.sin(up)); } }
        if (a.distanceTo(hip) > LEG) a.sub(hip).setLength(LEG).add(hip);
      }
      q.ankle[k].copy(a);
      q.knee[k].copy(kneeOf(hip, a, pole));
      q.down[k] = b.down[k];
    }
  }
  return out;
}
