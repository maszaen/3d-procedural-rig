/**
 * Badan yang tidak bertumpu di lantai: tergantung di tali, jatuh, masuk air, tenggelam, berenang, hanyut, tersentak. Sendinya titik
 * bermassa yang disambung tulang, badannya satu benda kaku. Sikap yang ditulis sutradara adalah tujuan ototnya, bukan letaknya:
 * gravitasi, air, arus, dan tali menarik badannya, ototnya melawan. Hasilnya direkam jadi `BodyTake`, jadi wajah, tatapan mata, dan
 * tangan yang memegang tetap ditulis di atasnya seperti biasa.
 *
 *   const b = new FreeBody({ scale: 1, water });
 *   b.stand(pose);                                                    // berangkat dari sikapnya sekarang
 *   const take = b.record(t0, 120, (t, q) => { q.legs = 9; ... });    // 120 frame
 *
 * Satuan meter, detik, kilogram. Letak di ruang set. Waktu di `act` dalam frame akting.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { clamp, smoothNoise, smoothstep } from '../mathx';
import type { Human, V3 } from './human';
import { BodyTake, takeFrame, type TakeFrame } from './take';

/** Air di sekitarnya. */
export interface Water {
  /** Tinggi mukanya di titik ini. */
  level(x: number, z: number, t: number): number;
  /** Arusnya di titik ini, meter per detik. */
  flow(p: T.Vector3, t: number, out: T.Vector3): T.Vector3;
}
/** Tujuan otot di satu saat. Tangan dan kaki ditulis seperti di `pose`: [luar, atas, depan] dari bahu dan pinggul, dalam panjang lengan dan tungkai. */
export interface Attitude {
  L: V3; R: V3; LF: V3; RF: V3;
  /** Siku diputar mengelilingi lengannya, derajat. */
  le: number; re: number;
  /** Ujung kaki terhadap tulang kering, derajat: 0 = tegak lurus, 90 = lurus seperti penari. */
  toes: number;
  /** Kepala terhadap badan, derajat: menoleh kiri +, mendongak +, miring kiri +. */
  hy: number; hp: number; hr: number;
  /** Titik yang ditatap kepalanya, ruang set. Menggantikan `hy` dan `hp` sejauh lehernya sampai. */
  look: T.Vector3 | null;
  /** Kuatnya otot: 0 = lemas, 6 = santai, 12 = sadar, 20 = sekuat tenaga. */
  arms: number; legs: number; neck: number;
  /** Kakinya dikunci di sikap tujuannya, 0..1: masuk air dari tempat tinggi, mendarat dengan kaki lurus. */
  lock: number;
  /** Badannya dituntun ke titik ini. `pull` = kuatnya (seperti otot), `most` = paling besar tarikannya, m/dtk². */
  to: T.Vector3 | null; pull: number; most: number;
  /** Badannya diputar ke hadap ini, `turn` = kuatnya. */
  face: T.Quaternion | null; turn: number;
  /** Orang yang sadar di dalam air menjaga badannya tegak, 0..1: kakinya di bawah, dan bersandar `[miring ke kiri, condong ke depan]` derajat. */
  upright: number; tip: [number, number];
  /** Talinya yang memuntir seluruh badan di sumbu lehernya sampai hadapnya `yaw` derajat, paling cepat `rate` derajat per detik. */
  wind: { yaw: number; rate: number } | null;
  /** Dorongan renangnya, m/dtk². */
  thrust: T.Vector3;
  /** Paru-paru: 1 penuh (mengapung), 0 kosong (tenggelam). */
  air: number;
}
export type Joint = 'pelvis' | 'neck' | 'head' | 'L' | 'R' | 'elbowL' | 'elbowR' | 'kneeL' | 'kneeR' | 'LF' | 'RF' | 'toeL' | 'toeR';
/**
 * Tali dari satu sendi ke satu titik: tidak pernah lebih panjang dari `length`. null = lepas. `firm` = juga tidak lebih pendek (genggaman).
 * `ease` = ditegangkan pelan selama sekian frame dari jaraknya waktu mulai: tangan yang menyambar batu menjangkau dulu, tidak meloncat ke sana.
 */
export interface Tie { joint: Joint; to: (t: number) => T.Vector3 | null; length: number | ((t: number) => number); firm?: boolean; ease?: number }
export interface FreeBodyOpts {
  scale?: number;
  water?: Water;
  ties?: Tie[];
  /** Benda padat: kembaliannya geseran keluar untuk bola berjari-jari `r`, atau null. */
  solid?: (p: T.Vector3, r: number) => T.Vector3 | null;
  /** Gesekan dengan benda padat itu: 0 = licin seperti di dalam air, 0,7 = baju di lantai kayu atau batu. */
  rub?: number;
  /** Udara di sekitarnya ikut menahan. 0 = hampa. */
  drag?: number;
  /** Ayunannya di ujung tali mereda sendiri, bagian per detik: gesekan tali di baloknya. */
  calm?: number;
  /** Tangan dan kakinya berganti sikap paling cepat sekian panjang anggota badan per detik: dari satu gerakan ke gerakan berikutnya tidak pernah meloncat. Di dalam air sekitar 7. */
  quick?: number;
  seed?: number;
}

const G = 9.81, FPS = 24, SUB = 10, ITER = 9, DEG = Math.PI / 180;
const P = 0, N = 1, H = 2, SL = 3, SR = 4, EL = 5, ER = 6, HL = 7, HR = 8, QL = 9, QR = 10, KL = 11, KR = 12, AL = 13, AR = 14, TL = 15, TR = 16, F = 17;
const INDEX: Record<Joint, number> = { pelvis: P, neck: N, head: H, L: HL, R: HR, elbowL: EL, elbowR: ER, kneeL: KL, kneeR: KR, LF: AL, RF: AR, toeL: TL, toeR: TR };
/** Massa tiap titik: sekitar 70 kg. */
const MASS = [11, 9, 5.2, 3.6, 3.6, 2.1, 2.1, 1.7, 1.7, 5.2, 5.2, 5.4, 5.4, 3.2, 3.2, 1, 1, 6];
/** Badan sebagai satu benda kaku: letak titiknya di ruang badan. Titik terakhir di depan dada, supaya arah hadapnya jelas. */
const TRUNK: Array<[number, V3]> = [
  [P, [0, 0, 0]], [N, [0, DIM.torsoLen, 0]], [SL, [DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0]], [SR, [-DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0]],
  [QL, [DIM.hipHalf, 0, 0]], [QR, [-DIM.hipHalf, 0, 0]], [F, [0, 0.2, 0.13]],
];
const HEAD = DIM.neck + DIM.headR, ARM = DIM.upperArm + DIM.foreArm;
/** Sejauh apa kepala bisa terkulai dari sumbu badannya, derajat. */
const NECK = 46;
/** Tulang: dari, ke, panjang. */
const BONES: Array<[number, number, number]> = [
  [N, H, HEAD], [SL, EL, DIM.upperArm], [SR, ER, DIM.upperArm], [EL, HL, DIM.foreArm], [ER, HR, DIM.foreArm],
  [QL, KL, DIM.thigh], [QR, KR, DIM.thigh], [KL, AL, DIM.shin], [KR, AR, DIM.shin], [AL, TL, DIM.footLen], [AR, TR, DIM.footLen],
];
/** Ruas yang ditahan air: titiknya, pangkal ruasnya, hambatan tegak lurus dan searah ruas (per meter), dan daya apungnya (m/dtk², paru-paru penuh). */
const WET: Array<[number, number, number, number, number]> = [
  [P, N, 3.6, 0.5, 0.1], [N, P, 3.6, 0.5, 0.9], [H, N, 1.7, 1.2, 1.1], [SL, P, 3.6, 0.5, 0.9], [SR, P, 3.6, 0.5, 0.9], [EL, SL, 5.4, 0.8, -0.2], [ER, SR, 5.4, 0.8, -0.2], [HL, EL, 7.5, 1.3, -0.5], [HR, ER, 7.5, 1.3, -0.5],
  [QL, P, 3.6, 0.5, -0.2], [QR, P, 3.6, 0.5, -0.2], [KL, QL, 4.6, 0.6, -0.6], [KR, QR, 4.6, 0.6, -0.6], [AL, KL, 5.4, 0.7, -0.9], [AR, KR, 5.4, 0.7, -0.9], [TL, AL, 7, 2.4, -0.9], [TR, AR, 7, 2.4, -0.9], [F, P, 3.6, 0.5, 1.1],
];
const RADIUS = [0.13, 0.12, 0.18, 0.07, 0.07, 0.045, 0.045, 0.05, 0.05, 0.09, 0.09, 0.07, 0.07, 0.05, 0.05, 0.04, 0.04, 0.1];
const v3 = () => new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

export const calmBody = (): Attitude => ({
  L: [0.12, -0.97, 0.06], R: [0.12, -0.97, 0.06], LF: [0.04, -0.985, 0.03], RF: [0.04, -0.985, 0.03], le: 0, re: 0, toes: 35, hy: 0, hp: 0, hr: 0, look: null, arms: 8, legs: 8, neck: 14, lock: 0,
  to: null, pull: 0, most: 6, face: null, turn: 0, upright: 0, tip: [0, 0], wind: null, thrust: v3(), air: 1,
});

const J1 = v3(), J2 = v3();
/** Lutut dan siku: dua ruas dari `root` ke `to`, menekuk ke arah `pole`. */
function joint(root: T.Vector3, to: T.Vector3, a: number, b: number, pole: T.Vector3, mid: T.Vector3, end: T.Vector3) {
  const dir = J1.copy(to).sub(root), d = clamp(dir.length(), Math.abs(a - b) + 0.02, (a + b) * 0.9995);
  if (dir.lengthSq() < 1e-8) dir.set(0, -1, 0);
  dir.normalize();
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), side = J2.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (side.lengthSq() < 1e-6) side.set(0, 0, 1).addScaledVector(dir, -dir.z);
  side.normalize();
  mid.copy(root).addScaledVector(dir, a * c).addScaledVector(side, a * Math.sqrt(1 - c * c));
  end.copy(root).addScaledVector(dir, d);
}
/** Titik badan kaku di ruang badannya sendiri. */
const ANCHOR = MASS.map(v3); TRUNK.forEach(([k, r]) => ANCHOR[k].set(...r));
/** Susunan badan kakunya terhadap titik beratnya, dan bagian massa tiap titiknya. */
const TRUNK_MASS = TRUNK.reduce((m, [k]) => m + MASS[k], 0), TRUNK_MID = TRUNK.reduce((c, [k, r]) => c.addScaledVector(v3().set(...r), MASS[k] / TRUNK_MASS), v3());
const TRUNK_REST = TRUNK.map(([k, r]) => ({ i: k, m: MASS[k] / TRUNK_MASS, r: v3().set(...r).sub(TRUNK_MID) }));
const t0 = v3(), t1 = v3(), t2 = v3(), t3 = v3(), t4 = v3(), t5 = v3(), t6 = v3(), qt = new T.Quaternion();

export class FreeBody {
  readonly scale: number;
  readonly p = MASS.map(v3);
  /** Letak satu langkah sebelumnya: dari sini lajunya. */
  private was = MASS.map(v3);
  private acc = MASS.map(v3);
  private aim = MASS.map(v3);
  private aimed = MASS.map(v3);
  /** Tujuan lutut dan mata kaki di ruang badannya sendiri. */
  private own = MASS.map(v3);
  private fresh = true;
  /** Putaran badannya. */
  readonly q = new T.Quaternion();
  readonly headQ = new T.Quaternion();
  /** Tarikan tali terakhir di tiap ikatan, meter yang dikoreksi per langkah. Untuk bunyi dan reaksi. */
  readonly tug: number[] = [];
  /** Sejak kapan dan dari sejauh apa tiap tali yang `ease` mulai menahan. */
  private since: Array<{ t: number; far: number } | undefined> = [];
  /** Sikap tangan dan kaki yang sedang dituju, sesudah dibatasi `quick`. */
  private eased: Record<'L' | 'R' | 'LF' | 'RF', V3> | null = null;
  private turnNow = v3();
  private steer = TRUNK.map(v3);
  readonly now: Attitude = calmBody();
  constructor(readonly o: FreeBodyOpts = {}) { this.scale = o.scale ?? 1; }

  /** Mulai dari satu sikap `TakeFrame`, dengan laju pinggulnya (m/dtk) dan putarannya (rad/dtk). */
  stand(f: TakeFrame, speed = v3(), spin = v3()) {
    const s = this.scale, put = (i: number, off: T.Vector3) => this.p[i].copy(off).multiplyScalar(s).add(f.pelvis);
    this.q.copy(f.torso); this.headQ.copy(f.head);
    for (const [i, r] of TRUNK) put(i, v3().set(...r).applyQuaternion(this.q));
    for (const i of [0, 1] as const) { put(EL + i, f.elbow[i]); put(HL + i, f.hand[i]); put(KL + i, f.knee[i]); put(AL + i, f.ankle[i]); put(TL + i, f.ankle[i].clone().addScaledVector(f.toe[i], DIM.footLen)); }
    this.p[H].copy(this.p[N]).addScaledVector(Y.clone().applyQuaternion(this.headQ), HEAD * s);
    const dt = 1 / FPS / SUB, mid = this.centre();
    this.p.forEach((p, i) => this.was[i].copy(p).addScaledVector(speed, -dt).addScaledVector(v3().crossVectors(spin, p.clone().sub(mid)), -dt));
    this.fresh = true;
    return this;
  }
  centre() { const c = v3(); let m = 0; this.p.forEach((p, i) => { c.addScaledVector(p, MASS[i]); m += MASS[i]; }); return c.multiplyScalar(1 / m); }
  /** Laju satu sendi, meter per detik. */
  speed(j: Joint) { const i = INDEX[j]; return this.p[i].clone().sub(this.was[i]).multiplyScalar(FPS * SUB); }
  at(j: Joint) { return this.p[INDEX[j]].clone(); }
  /** Titik di ruang badan → ruang set. */
  spot(...r: V3) { return v3().set(...r).multiplyScalar(this.scale).applyQuaternion(this.q).add(this.p[P]); }

  /** Letak yang dituju otot, di ruang set. */
  private target(a: Attitude, dt: number) {
    const s = this.scale, { p, q, aim } = this, mid = t0, end = t1, pole = t2, root = t3, to = t4, most = this.o.quick ? this.o.quick * dt : 0;
    if (!most) this.eased = null; else this.eased ??= { L: [...a.L], R: [...a.R], LF: [...a.LF], RF: [...a.RF] };
    const go = (k: 'L' | 'R' | 'LF' | 'RF'): V3 => { if (!this.eased) return a[k]; const e = this.eased[k], d = Math.hypot(a[k][0] - e[0], a[k][1] - e[1], a[k][2] - e[2]), u = d > most ? most / d : 1; for (let c = 0; c < 3; c++) e[c] += (a[k][c] - e[c]) * u; return e; };
    for (const i of [0, 1] as const) {
      const sd = i ? -1 : 1, hand = go(i ? 'R' : 'L'), foot = go(i ? 'RF' : 'LF');
      root.set(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0); to.set(hand[0] * sd, hand[1], hand[2]).multiplyScalar(ARM).add(root);
      // Siku: menggantung = ke belakang, di depan = ke bawah, terangkat = ke samping.
      const high = smoothstep(-0.25, 0.75, hand[1]), front = smoothstep(0.1, 0.6, hand[2]) * (1 - high);
      pole.set(0.52, -0.42, -0.74).lerp(mid.set(0.5, -0.86, -0.12), front).lerp(mid.set(0.86, -0.25, 0.12), high); pole.x *= sd;
      pole.applyAxisAngle(mid.subVectors(to, root).normalize(), (i ? a.re : a.le) * sd * DEG);
      joint(root, to, DIM.upperArm, DIM.foreArm, pole, mid, end);
      aim[EL + i].copy(mid); aim[HL + i].copy(end);
      root.set(sd * DIM.hipHalf, 0, 0); to.set(foot[0] * sd, foot[1], foot[2]).multiplyScalar(DIM.L).add(root);
      pole.set(sd * 0.2, Math.max(0, foot[2]), Math.max(0.12, -foot[1]));
      joint(root, to, DIM.thigh, DIM.shin, pole, mid, end);
      aim[KL + i].copy(mid); aim[AL + i].copy(end);
      // Ujung kaki: di bidang tulang kering, menekuk ke depan.
      const shin = t5.copy(end).sub(mid).normalize(), ahead = t6.set(sd * 0.1, 0, 1).addScaledVector(shin, -shin.z).normalize(), t = a.toes * DEG;
      aim[TL + i].copy(end).addScaledVector(ahead, DIM.footLen * Math.cos(t)).addScaledVector(shin, DIM.footLen * Math.sin(t));
    }
    let hy = a.hy, hp = a.hp;
    if (a.look) { const d = a.look.clone().sub(p[H]).applyQuaternion(q.clone().invert()); /* Yang ada di atas ubun-ubunnya dicapai dengan mendongak, bukan dengan memutar lehernya ke belakang. */ const ahead = Math.max(d.z, 0.4 * d.length()); hy = clamp(Math.atan2(d.x, ahead) / DEG, -72, 72); hp = clamp(Math.atan2(d.y, Math.hypot(d.x, ahead)) / DEG, -46, 58); }
    // Lehernya berputar menyusul, tidak meloncat.
    const k = 1 - Math.exp(-dt * a.neck * 0.7);
    this.turnNow.x += (hy - this.turnNow.x) * k; this.turnNow.y += (hp - this.turnNow.y) * k; this.turnNow.z += (a.hr - this.turnNow.z) * k;
    aim[H].set(0, 1, 0).applyEuler(new T.Euler(-this.turnNow.y * 0.55 * DEG, 0, -this.turnNow.z * DEG)).multiplyScalar(HEAD).add(v3().set(0, DIM.torsoLen, 0));
    for (const i of [KL, KR, AL, AR]) this.own[i].copy(aim[i]);
    for (const i of [H, EL, ER, HL, HR, KL, KR, AL, AR, TL, TR]) aim[i].multiplyScalar(s).applyQuaternion(q).add(p[P]);
  }

  /** Satu langkah kecil. `t` dalam frame. */
  step(dt: number, t: number) {
    const { p, was, acc, aim, aimed, now: a, o } = this, s = this.scale, vel = t0, d = t1, flow = t2, axis = t3, pull = t4, across = t5;
    this.target(a, dt);
    if (this.fresh) { aim.forEach((q, i) => aimed[i].copy(q)); this.fresh = false; }
    acc.forEach((q) => q.set(0, -G, 0));
    const ties0 = !!o.calm && (o.ties ?? []).some((k) => k.to(t));
    // Otot: pegas yang teredam ke tujuannya. Yang ditarik menarik balik pangkalnya.
    const muscle = (i: number, base: number, w: number, most: number) => {
      vel.subVectors(p[i], was[i]).multiplyScalar(1 / dt); d.subVectors(aim[i], aimed[i]).multiplyScalar(1 / dt); if (d.length() > 14) d.setLength(14);
      pull.copy(aim[i]).sub(p[i]).multiplyScalar(w * w).addScaledVector(d.sub(vel), 1.7 * w);
      if (pull.length() > most) pull.setLength(most);
      acc[i].add(pull); acc[base].addScaledVector(pull, -MASS[i] / MASS[base]);
    };
    for (const i of [0, 1]) { muscle(EL + i, SL + i, a.arms, 160); muscle(HL + i, SL + i, a.arms, 190); muscle(KL + i, QL + i, a.legs, 130); muscle(AL + i, QL + i, a.legs, 150); muscle(TL + i, AL + i, a.legs * 1.3, 120); }
    muscle(H, N, a.neck, 170);
    aim.forEach((q, i) => aimed[i].copy(q));
    // Tuntunan sutradara: seluruh badan bergeser atau berputar bersama.
    if (a.to && a.pull > 0) {
      const v = t5.set(0, 0, 0); let m = 0; p.forEach((q, i) => { v.addScaledVector(q, MASS[i] / dt).addScaledVector(was[i], -MASS[i] / dt); m += MASS[i]; }); v.multiplyScalar(1 / m);
      pull.copy(a.to).sub(p[P]).multiplyScalar(a.pull * a.pull).addScaledVector(v, -1.8 * a.pull);
      if (pull.length() > a.most) pull.setLength(a.most);
      acc.forEach((q) => q.add(pull));
    }
    if (a.face && a.turn > 0) {
      // Hanya memutar: dorongannya di seluruh badan dijumlahkan nol, jadi orang yang tergantung tidak terayun karenanya.
      const push = this.steer, net = across.set(0, 0, 0);
      TRUNK_REST.forEach(({ i, m, r }, k) => { d.copy(r).multiplyScalar(s).applyQuaternion(a.face!); push[k].copy(d).multiplyScalar(a.turn * a.turn).addScaledVector(vel.subVectors(p[i], was[i]).multiplyScalar(1 / dt), -1.7 * a.turn); d.copy(p[i]); push[k].addScaledVector(d, -a.turn * a.turn); net.addScaledVector(push[k], m); });
      TRUNK_REST.forEach(({ i }, k) => acc[i].add(push[k]).sub(net));
    }
    acc.forEach((q) => q.add(a.thrust));
    if (a.upright > 0) {
      // Kakinya mengayuh untuk memutar seluruh badannya tegak: momennya dibagi ke semua titik, jadi badannya tidak bergeser karenanya.
      const mid = d.copy(this.centre()), front = vel.copy(Z).applyQuaternion(this.q).setY(0); if (front.lengthSq() < 1e-4) front.set(0, 0, 1); front.normalize();
      const side = flow.crossVectors(Y, front), want = pull.copy(Y).addScaledVector(front, Math.tan(a.tip[1] * DEG)).addScaledVector(side, Math.tan(a.tip[0] * DEG)).normalize(), have = axis.copy(Y).applyQuaternion(this.q), turn = t6.crossVectors(have, want);
      let ang = Math.asin(Math.min(1, turn.length())); if (have.dot(want) < 0) ang = Math.PI - ang;
      if (turn.lengthSq() > 1e-10) turn.normalize(); else turn.copy(side);
      const most = 150 * DEG * dt * a.upright, by = clamp(ang * 3.4 * dt * a.upright, -most, most); qt.setFromAxisAngle(turn, by);
      for (const list of [p, was, aim, aimed]) for (const q of list) q.sub(mid).applyQuaternion(qt).add(mid);
      this.q.premultiply(qt);
    }
    if (a.wind) {
      // Berputar utuh di sumbu tegak lewat lehernya: letak dan lajunya sama-sama diputar, jadi tidak ada tenaga yang bertambah.
      const now = d.copy(Z).applyQuaternion(this.q), off = a.wind.yaw * DEG - Math.atan2(now.x, now.z), by = Math.atan2(Math.sin(off), Math.cos(off)), most = a.wind.rate * DEG * dt, turn = clamp(by * 2.2 * dt, -most, most), c = Math.cos(turn), n = Math.sin(turn), ax = p[N].x, az = p[N].z;
      for (const list of [p, was, aim, aimed]) for (const q of list) { const x = q.x - ax, z = q.z - az; q.x = ax + x * c + z * n; q.z = az - x * n + z * c; }
      this.q.premultiply(qt.setFromAxisAngle(Y, turn));
    }
    p.forEach((q, i) => {
      vel.subVectors(q, was[i]).multiplyScalar(1 / dt).addScaledVector(acc[i], dt);
      let wet = 0;
      if (o.water) {
        const top = o.water.level(q.x, q.z, t), r = RADIUS[i] * s;
        wet = clamp((top - q.y + r) / (2 * r), 0, 1);
      }
      const [, base, cn, ct, lift] = WET[i];
      if (wet > 0) {
        // Di air beratnya hampir hilang, dan air menahan jauh lebih kuat tegak lurus ruasnya daripada searah.
        vel.y += (G + (lift > 0 ? lift * a.air : lift - 0.25 * (1 - a.air))) * wet * dt;
        o.water!.flow(q, t, flow);
        axis.subVectors(q, p[base]).normalize();
        d.subVectors(vel, flow);
        const along = d.dot(axis), fast = d.length();
        across.copy(d).addScaledVector(axis, -along);
        // Menghantam air dengan kencang: yang di belakang kakinya bergerak di rongga udara yang dibuka kakinya, jadi hampir tidak tertahan.
        const cave = i < AL || i === F ? 1 - 0.8 * smoothstep(3.5, 9, fast) : 1 - 0.45 * smoothstep(5, 12, fast);
        const keepN = 1 / (1 + (cn * fast * cave + 0.35) * wet * dt), keepT = 1 / (1 + (ct * fast * cave + 0.2) * wet * dt);
        vel.copy(flow).addScaledVector(axis, along * keepT).addScaledVector(across, keepN);
      } else if (o.drag !== 0) vel.multiplyScalar(1 / (1 + (0.0045 * (o.drag ?? 1) * vel.length() + (ties0 ? o.calm ?? 0 : 0)) * dt));
      if (vel.length() > 40) vel.setLength(40);
      was[i].copy(q); q.addScaledVector(vel, dt);
    });
    this.solve(t);
  }

  private solve(t: number) {
    const { p, o } = this, s = this.scale, d = t6;
    const ties = (o.ties ?? []).map((k, j) => {
      const i = INDEX[k.joint], to = k.to(t); let len = typeof k.length === 'number' ? k.length : k.length(t);
      if (!to) this.since[j] = undefined; else if (k.ease) { const w = (this.since[j] ??= { t, far: p[i].distanceTo(to) }); len += Math.max(0, w.far - len) * (1 - smoothstep(0, k.ease, t - w.t)); }
      return { i, to, len, firm: k.firm };
    });
    ties.forEach((_, k) => (this.tug[k] = 0));
    for (let n = 0; n < ITER; n++) {
      ties.forEach((k, j) => {
        if (!k.to) return;
        d.subVectors(p[k.i], k.to);
        const l = d.length();
        if (l <= k.len && !k.firm) return;
        if (l < 1e-6) return;
        p[k.i].addScaledVector(d, -(l - k.len) / l); this.tug[j] += l - k.len;
      });
      for (const [a, b, len] of BONES) {
        d.subVectors(p[b], p[a]);
        const l = d.length() || 1e-6, wa = this.held(a) ? 0.2 / MASS[a] : 1 / MASS[a], wb = 1 / MASS[b], k = (l - len * s) / l / (wa + wb);
        p[a].addScaledVector(d, k * wa); p[b].addScaledVector(d, -k * wb);
      }
      if (this.now.lock > 0) for (const i of [0, 1]) for (const j of [N, F, QL + i]) for (const e of [AL + i, KL + i]) {
        // Jaraknya ke tiga titik di badan ditahan, jadi hentakannya sampai ke badan, bukan melipat lututnya.
        const len = this.own[e].distanceTo(ANCHOR[j]) * s;
        d.subVectors(p[e], p[j]); const l = d.length() || 1e-6, wa = 0.12 / MASS[j], wb = 1 / MASS[e], k = (0.6 * this.now.lock * (l - len)) / l / (wa + wb);
        p[j].addScaledVector(d, k * wa); p[e].addScaledVector(d, -k * wb);
      }
      this.trunk();
      this.apart();
      if (o.solid) p.forEach((q, i) => {
        const out = o.solid!(q, RADIUS[i] * s);
        if (!out) return;
        q.add(out);
        // Gesekan: geseran sejajar permukaannya ditahan sekuat tekanannya.
        const press = out.length(); if (!o.rub || press < 1e-9) return;
        const n = t4.copy(out).multiplyScalar(1 / press), slid = t5.subVectors(q, this.was[i]); slid.addScaledVector(n, -slid.dot(n));
        const l = slid.length(); if (l > 1e-9) q.addScaledVector(slid, -Math.min(1, (o.rub * press) / l));
      });
    }
  }
  private held(i: number) { return i <= SR && i !== H || i === QL || i === QR; }
  /** Badannya satu benda kaku: titik-titiknya dikembalikan ke susunannya, putarannya dicari dari letaknya. */
  private trunk() {
    const { p, q } = this, s = this.scale;
    let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, dx = 0, dy = 0, dz = 0;
    for (const { i, m } of TRUNK_REST) { const a = p[i]; cx += a.x * m; cy += a.y * m; cz += a.z * m; }
    for (const { i, m, r } of TRUNK_REST) {
      const a = p[i], x = (a.x - cx) * m * s, y = (a.y - cy) * m * s, z = (a.z - cz) * m * s;
      ax += x * r.x; ay += y * r.x; az += z * r.x; bx += x * r.y; by += y * r.y; bz += z * r.y; dx += x * r.z; dy += y * r.z; dz += z * r.z;
    }
    for (let k = 0; k < 5; k++) {
      const e0 = t0.set(1, 0, 0).applyQuaternion(q), e1 = t1.set(0, 1, 0).applyQuaternion(q), e2 = t2.set(0, 0, 1).applyQuaternion(q);
      const wx = e0.y * az - e0.z * ay + e1.y * bz - e1.z * by + e2.y * dz - e2.z * dy, wy = e0.z * ax - e0.x * az + e1.z * bx - e1.x * bz + e2.z * dx - e2.x * dz, wz = e0.x * ay - e0.y * ax + e1.x * by - e1.y * bx + e2.x * dy - e2.y * dx;
      const sum = Math.abs(e0.x * ax + e0.y * ay + e0.z * az + e1.x * bx + e1.y * by + e1.z * bz + e2.x * dx + e2.y * dy + e2.z * dz) + 1e-9, turn = Math.hypot(wx, wy, wz) / sum;
      if (turn < 1e-6) break;
      q.premultiply(qt.setFromAxisAngle(t3.set(wx, wy, wz).multiplyScalar(1 / (turn * sum)), turn)).normalize();
    }
    for (const { i, r } of TRUNK_REST) { const a = p[i].copy(r).multiplyScalar(s).applyQuaternion(q); a.x += cx; a.y += cy; a.z += cz; }
  }
  /** Lengan dan kaki tidak masuk ke badan dan kepala, lutut tidak menekuk ke depan. */
  private apart() {
    const { p, q } = this, s = this.scale, d = t0, front = t1.copy(Z).applyQuaternion(q), up = t2.subVectors(p[N], p[P]);
    const long = up.length(); up.multiplyScalar(1 / long);
    for (const i of [EL, ER, HL, HR, KL, KR, AL, AR]) {
      const u = clamp(d.subVectors(p[i], p[P]).dot(up), 0, long), room = (i <= HR ? 0.135 : 0.1) * s;
      d.subVectors(p[i], p[P]).addScaledVector(up, -u);
      let l = d.length();
      if (l < room && u > 0 && u < long && l > 1e-5) p[i].addScaledVector(d, (room - l) / l);
      d.subVectors(p[i], p[H]); l = d.length();
      if (l < (DIM.headR + 0.05) * s && l > 1e-5) p[i].addScaledVector(d, ((DIM.headR + 0.05) * s - l) / l);
    }
    for (const i of [0, 1]) {
      // Lutut selalu di depan garis pinggul ke mata kaki.
      const mid = t3.copy(p[QL + i]).lerp(p[AL + i], 0.5), out = d.subVectors(p[KL + i], mid).dot(front), least = 0.012 * s;
      if (out < least) { p[KL + i].addScaledVector(front, (least - out) * 0.6); p[AL + i].addScaledVector(front, -(least - out) * 0.4); }
    }
    // Leher: kepalanya tidak pernah terkulai lebih dari lehernya bisa, dan tidak masuk ke bahu.
    const lean = d.subVectors(p[H], p[N]).normalize().dot(up), most = Math.cos(NECK * DEG);
    if (lean < most) {
      const flat = d.addScaledVector(up, -lean); if (flat.lengthSq() < 1e-6) flat.copy(front);
      flat.normalize().multiplyScalar(Math.sin(NECK * DEG)).addScaledVector(up, most).multiplyScalar(HEAD * s).add(p[N]);
      const off = flat.sub(p[H]); p[H].addScaledVector(off, 0.8); p[N].addScaledVector(off, -0.2 * MASS[H] / MASS[N]);
    }
    const gap = d.subVectors(p[KL], p[KR]).length(), least = 0.12 * s;
    if (gap < least && gap > 1e-5) { p[KL].addScaledVector(d, (least - gap) / gap / 2); p[KR].addScaledVector(d, -(least - gap) / gap / 2); }
  }

  /** Sikapnya sekarang sebagai satu baris rekaman. */
  frame(out = takeFrame(), floor = 0): TakeFrame {
    const { p, q } = this, s = this.scale, root = p[P], off = (i: number, to: T.Vector3) => to.subVectors(p[i], root).multiplyScalar(1 / s);
    out.pelvis.copy(root); out.torso.copy(q); out.axis.subVectors(p[QL], p[QR]).normalize(); out.floor = floor;
    // Kepala: tegaknya dari leher ke tengah kepala, hadapnya menurut lehernya.
    const up = v3().subVectors(p[H], p[N]).normalize(), ahead = v3().set(Math.sin(this.turnNow.x * DEG), 0, Math.cos(this.turnNow.x * DEG)).applyQuaternion(q);
    ahead.addScaledVector(up, -ahead.dot(up)).normalize();
    this.headQ.setFromRotationMatrix(new T.Matrix4().makeBasis(v3().crossVectors(up, ahead), up, ahead)).multiply(new T.Quaternion().setFromAxisAngle(X, -this.turnNow.y * 0.45 * DEG));
    out.head.copy(this.headQ);
    const face = Z.clone().applyQuaternion(q), flat = Math.hypot(face.x, face.z);
    if (flat > 0.25) { const y = Math.atan2(face.x, face.z); out.yaw += Math.atan2(Math.sin(y - out.yaw), Math.cos(y - out.yaw)); }
    for (const i of [0, 1] as const) {
      off(EL + i, out.elbow[i]); off(HL + i, out.hand[i]); off(KL + i, out.knee[i]); off(AL + i, out.ankle[i]);
      out.toe[i].subVectors(p[TL + i], p[AL + i]).normalize(); out.foot[i] = Math.atan2(out.toe[i].x, out.toe[i].z); out.down[i] = 0;
    }
    return out;
  }
  /**
   * Jalankan `frames` frame dan rekam. `act` menulis tujuan ototnya di setiap langkah kecil: `t` = frame akting, `q` = sikap yang
   * bertahan dari langkah sebelumnya. `seen` dipanggil sekali per frame yang direkam.
   */
  record(t0: number, frames: number, act: (t: number, q: Attitude, body: FreeBody) => void, seen?: (t: number, body: FreeBody) => void) {
    const take = new BodyTake(t0, this.scale), f = takeFrame(), dt = 1 / FPS / SUB;
    this.frame(f, this.p[P].y - 1);
    const yaw = Z.clone().applyQuaternion(this.q); f.yaw = Math.atan2(yaw.x, yaw.z);
    act(t0, this.now, this); take.push(f); seen?.(t0, this);
    for (let n = 1; n <= frames; n++) {
      for (let k = 1; k <= SUB; k++) { const t = t0 + n - 1 + k / SUB; act(t, this.now, this); this.step(dt, t); }
      this.frame(f, this.p[P].y - 1); take.push(f); seen?.(t0 + n, this);
    }
    return take;
  }
}

/** Sikap yang berganti halus di antara kunci-kuncinya: angka dan [luar, atas, depan] yang tidak ditulis di satu kunci mengikuti kunci sebelum dan sesudahnya. */
export function keyed<K extends keyof Attitude>(keys: Array<[t: number, a: Partial<Pick<Attitude, K>>]>) {
  type Num = number | V3;
  const names = [...new Set(keys.flatMap(([, a]) => Object.keys(a)))] as K[], lines = names.map((k) => {
    const list = keys.filter(([, a]) => a[k] !== undefined).map(([t, a]) => [t, a[k] as unknown as Num] as const), wide = Array.isArray(list[0][1]) ? 3 : 1;
    const part = Array.from({ length: wide }, (_, c) => list.map(([, v]) => (Array.isArray(v) ? v[c] : (v as number))));
    const ts = list.map(([t]) => t), at = (vs: number[], t: number) => {
      const n = ts.length;
      if (t <= ts[0]) return vs[0];
      if (t >= ts[n - 1]) return vs[n - 1];
      let i = 0;
      while (ts[i + 1] < t) i++;
      const slope = (j: number) => { if (j <= 0 || j >= n - 1) return 0; const a = (vs[j] - vs[j - 1]) / (ts[j] - ts[j - 1]), b = (vs[j + 1] - vs[j]) / (ts[j + 1] - ts[j]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
      const d = ts[i + 1] - ts[i], u = (t - ts[i]) / d, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * vs[i] + (u3 - 2 * u2 + u) * d * slope(i) + (-2 * u3 + 3 * u2) * vs[i + 1] + (u3 - u2) * d * slope(i + 1);
    };
    return (t: number) => (wide === 1 ? at(part[0], t) : (part.map((vs) => at(vs, t)) as V3));
  });
  return (t: number, q: Attitude) => { names.forEach((k, i) => { (q as unknown as Record<string, unknown>)[k as string] = lines[i](t); }); };
}
/** Goyangan kecil yang tidak berulang, −1..1. */
export const sway = (t: number, seed: number, hz = 0.6) => smoothNoise((t / FPS) * hz * 2, seed * 13.7);
/** Sikap orang ini di frame `t` sebagai satu baris rekaman, di ruang set: titik berangkat badan yang dilepas. */
export function frameOf(h: Human, t: number, out = takeFrame()): TakeFrame {
  h.part('pelvis', t);
  const w = h.wp, m = h.space?.(t).clone().invert(), turn = new T.Quaternion(), rel = (p: T.Vector3, to: T.Vector3) => to.subVectors(p, w.pelvis).applyQuaternion(turn);
  if (m) m.decompose(v3(), turn, v3());
  out.pelvis.copy(w.pelvis); if (m) out.pelvis.applyMatrix4(m);
  out.torso.copy(w.torsoQ).premultiply(turn); out.head.copy(w.headQ).premultiply(turn); rel(w.hip[0], out.axis); out.axis.sub(rel(w.hip[1], v3())).normalize();
  for (const i of [0, 1] as const) { rel(w.knee[i], out.knee[i]); rel(w.ankle[i], out.ankle[i]); rel(w.elbow[i], out.elbow[i]); rel(w.hand[i], out.hand[i]); out.toe[i].subVectors(w.toe[i], w.ankle[i]).applyQuaternion(turn).normalize(); }
  out.yaw = (h.get('yaw', t) * Math.PI) / 180;
  return out;
}
