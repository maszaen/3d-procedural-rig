/**
 * DEAD EYE · Episode 1 · Scene 1 — "Bukan di Sini".
 *
 * Gapura barat Port Belle Rive, siang. Benny duduk di peti tanpa sepatu main koin, Cole makan apel, Abe menyikat
 * lalu memeriksa kaki kudanya, Walt "tidur" di bangku dengan topi menutupi muka. Obrolan soal Dead Eye → Walt
 * menyela, mengajak ke rumahnya di Redrock → naik kuda → jalan santai keluar kota sambil ngobrol → Benny curi start
 * balapan → satu per satu memacu → finis di Jembatan Besar Redrock.
 *
 * Kamera & shot: `s01Cameras.ts` (posisi, reaksi pendengar, dan perpindahan perhatian).
 * Dialog = subtitle teks (durasi ±15 huruf/detik + jeda "..."), audio TTS menyusul.
 * Semua waktu = detik scene. Heading: maju = (sin h, cos h); 0 = +z, 90 = +x (timur), −90 = barat.
 */
import { SceneBuilder } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import type { Gesture } from '../cast';
import type { Expression } from '../../sim/face';
import type { HandProp } from '../scene';
import type { MapElement } from '../../sim/customMap';
import { deCast, deHorse, type DeCastId } from './cast';
import { shootDE01S01, type LineEv } from './s01Cameras';

/* ───────── tata letak gapura barat Port Belle Rive (boulevard z 22.5; trotoar selatan z 30.5…33.7, tinggi 0.15) ───────── */

const RAIL_Z = 29.95;
/** Kuda tertambat menghadap tiang tambat (heading 0 = +z), kepala di atas palang. */
const TIED = {
  bennyH: { x: 922.0, z: 28.7, heading: 0 },
  coleH: { x: 925.0, z: 28.7, heading: 0 },
  abeH: { x: 928.0, z: 28.7, heading: 0 },
  waltH: { x: 931.0, z: 28.7, heading: 0 },
} as const;
/** Sisi kiri kuda (heading 0 → kiri = +x) = sisi naik. */
const mountSpot = (h: { x: number; z: number }) => ({ x: h.x + 0.78, z: h.z - 0.2 });

/** Properti peta adegan (dipasang di spesifikasi peta pack). */
/** Tinggi permukaan trotoar (terukur 0.150 m). Prop di trotoar wajib beralas di sini — default `y0` membaca medan
 *  peta tambahan yang tidak mengenal trotoar kota (= 0) sehingga prop tenggelam 15 cm & tokoh tampak duduk melayang. */
const WALK_Y = 0.15;

export const DE01_S01_PROPS: MapElement[] = [
  { kind: 'prop', prop: 'hitch', x: 923.5, z: RAIL_Z, size: 4.4 },
  { kind: 'prop', prop: 'hitch', x: 929.5, z: RAIL_Z, size: 4.4 },
  { kind: 'prop', prop: 'trough', x: 919.0, z: 29.45 },
  // peti duduk Benny (muka menghadap jalan) & bangku Walt (sandaran ke dinding toko)
  // tepat di bawah pinggul Benny yang duduk menghadap Cole (heading 105°): pinggul ±0.2 m di belakang titik kakinya
  { kind: 'prop', prop: 'seatCrate', x: 922.36, z: 31.45, yaw: 105, size: 0.43, y0: WALK_Y }, // puncak 0.58 = dasar pinggul Benny
  { kind: 'prop', prop: 'groundBench', x: 931.6, z: 32.95, yaw: 180, y0: WALK_Y, solid: 'back' }, // hanya sandaran padat → pinggul Walt di tengah dudukan
  // barang dagangan & tong di depan toko
  { kind: 'prop', prop: 'barrel', x: 915.6, z: 33.05, y0: WALK_Y },
  { kind: 'prop', prop: 'sack', x: 916.5, z: 33.25, y0: WALK_Y },
  { kind: 'prop', prop: 'sack', x: 916.9, z: 32.75, size: 0.8, y0: WALK_Y },
  { kind: 'prop', prop: 'crate', x: 920.0, z: 33.2, size: 0.6, y0: WALK_Y },
  { kind: 'prop', prop: 'crate', x: 920.0, z: 33.2, y0: 0.75, size: 0.45 },
  { kind: 'prop', prop: 'barrel', x: 939.8, z: 33.05, y0: WALK_Y },
  { kind: 'prop', prop: 'crate', x: 940.8, z: 33.15, size: 0.7, y0: WALK_Y },
  // gerobak terparkir di seberang (depan hotel)
  { kind: 'prop', prop: 'wagon', x: 950.5, z: 16.6, yaw: 90 },
];

/* ───────── rute kuda ───────── */

type Leg = [number, number, number, number?];

function legTime(d: number, v0: number, vmax: number, v1: number) {
  const A = 7.0;
  const B = 4.2;
  v0 = Math.min(v0, vmax);
  v1 = Math.min(v1, vmax);
  const dAcc = (vmax * vmax - v0 * v0) / (2 * A);
  const dDec = (vmax * vmax - v1 * v1) / (2 * B);
  if (dAcc + dDec <= d) return (vmax - v0) / A + (vmax - v1) / B + (d - dAcc - dDec) / vmax;
  const vp = Math.max(v0, v1, Math.sqrt(Math.max(0, (2 * A * B * d + B * v0 * v0 + A * v1 * v1) / (A + B))));
  return Math.max((vp - v0) / A + (vp - v1) / B, d / Math.max(0.5, vp));
}

/**
 * Seluruh lintasan dalam satu key; kecepatan lewat tiap titik dibatasi sudut belok. Mengembalikan perkiraan detik tiba
 * di SETIAP titik (profil fisika) untuk menjadwalkan dialog & kejadian lain.
 */
function route(b: SceneBuilder, h: string, t0: number, from: [number, number], legs: Leg[], v0 = 0, carryLast = 0) {
  let t = t0;
  let [px, pz] = from;
  let vIn = v0;
  const pts: Array<[number, number, number, number]> = [];
  const times: number[] = [];
  legs.forEach(([x, z, v], i) => {
    let exit = i === legs.length - 1 ? carryLast : 0;
    const nx = legs[i + 1];
    if (nx) {
      const a0 = Math.atan2(x - px, z - pz);
      const a1 = Math.atan2(nx[0] - x, nx[1] - z);
      let th = Math.abs(a1 - a0) % (2 * Math.PI);
      if (th > Math.PI) th = 2 * Math.PI - th;
      const vCorner = th < 0.05 ? 99 : Math.sqrt(9 * Math.max(2.5, 6 / Math.tan(th / 2)));
      exit = Math.max(1.2, Math.min(v, nx[2], vCorner));
    }
    pts.push([x, z, v, exit]);
    t += legTime(Math.hypot(x - px, z - pz), vIn, v, exit);
    times.push(t);
    vIn = exit;
    px = x;
    pz = z;
  });
  const [p0, ...rest] = pts;
  b.ride(h, t0, p0[0], p0[1], p0[2], p0[2] > 6, p0[3], rest);
  return times;
}

/** Arah kepala (derajat, + = menoleh kiri) dari posisi/arah `a` ke titik `p`, dibatasi ±75°. */
function headTo(a: { x: number; z: number; heading: number }, p: { x: number; z: number }) {
  const bearing = (Math.atan2(p.x - a.x, p.z - a.z) * 180) / Math.PI;
  let d = (((bearing - a.heading) % 360) + 540) % 360 - 180;
  d = Math.max(-75, Math.min(75, d));
  return Math.round(d);
}

/* ───────── kecepatan ───────── */
const WALK = 1.9;
const TROT = 3.4;

export function buildDE01S01(): RigmoProject {
  const b = new SceneBuilder('de01_s01', 'Dead Eye · Ep 1 · S01 — Bukan di Sini', { lines: {} });

  /* ═════════ PEMERAN ═════════ */
  const P = {
    // duduk menyamping di peti, badan menghadap Cole (lawan bicara) — bukan memunggungi obrolan sambil menatap jalan
    benny: { x: 922.6, z: 31.45, heading: 105 },
    cole: { x: 924.15, z: 30.95, heading: -72 },
    abe: { x: 928.8, z: 28.6, heading: -90 },
    walt: { x: 931.6, z: 32.62, heading: 180 },
  };
  deCast(b, 'benny', P.benny);
  deCast(b, 'cole', P.cole);
  deCast(b, 'abe', P.abe);
  deCast(b, 'walt', P.walt);
  for (const [id, st] of Object.entries(TIED)) deHorse(b, id as keyof typeof TIED, st);

  /* State akting per tokoh: dudukan & barang dibawa terus sampai diubah. */
  interface ActState {
    seat?: number;
    prop?: HandProp;
    rest: Gesture;
    expr: Expression;
    head: number;
    pitch?: number;
  }
  const S: Record<string, ActState> = {
    benny: { seat: 0.5, prop: 'coin', rest: 'coin', expr: 'smirk', head: 0 },
    cole: { prop: 'apple', rest: 'eat', expr: 'neutral', head: 0 },
    abe: { prop: 'brush', rest: 'brush', expr: 'neutral', head: 4 },
    walt: { seat: 0.51, rest: 'doze', expr: 'neutral', head: 0, pitch: -40 },
  };
  const A = (id: DeCastId, t: number, pose?: Gesture, expr?: Expression, head?: number, pitch?: number) => {
    const s = S[id];
    b.act(id, t, pose ?? s.rest, expr ?? s.expr, head ?? s.head, 0, 0, { seat: s.seat, prop: s.prop, pitch: pitch ?? s.pitch });
  };
  /** Ubah state istirahat tokoh (dan langsung terapkan). */
  const setRest = (id: DeCastId, t: number, patch: Partial<ActState>) => {
    Object.assign(S[id], patch);
    A(id, t);
  };

  for (const id of ['benny', 'cole', 'abe', 'walt'] as const) A(id, 0);

  /* Dialog berurutan: kursor waktu T; tiap baris = pose bicara → teks → kembali ke pose istirahat. */
  let T = 4.2;
  /** catatan waktu tiap baris (urutan bicara) → dipakai modul kamera untuk cut per pembicara */
  const LN: LineEv[] = [];
  const say = (
    id: DeCastId,
    text: string,
    o: { gap?: number; pose?: Gesture; expr?: Expression; head?: number; pitch?: number; after?: Gesture; afterExpr?: Expression; noAfter?: boolean } = {},
  ) => {
    const t = T + (o.gap ?? 0.4);
    A(id, t - 0.25, o.pose ?? 'talk', o.expr, o.head, o.pitch);
    const end = b.line(id, t, text);
    LN.push({ id, t, end });
    if (o.afterExpr) S[id].expr = o.afterExpr;
    if (!o.noAfter) A(id, end + 0.2, o.after, undefined, o.head);
    T = end;
    return { t, end };
  };

  /* ═════════ 1. OBROLAN DI GAPURA (blocking hidup: berdiri/duduk, maju/mundur, mondar-mandir, jongkok) ═════════ */
  /** Jalan dari posisi sekarang ke titik baru (jangkar di t0 agar tidak berangkat lebih awal). */
  const at: Record<string, { x: number; z: number; heading: number }> = { benny: { ...P.benny }, cole: { ...P.cole }, abe: { ...P.abe } };
  /** `strafe` = langkah pendek mundur/menyamping dengan badan tetap menghadap `to.heading` (tidak balik badan). */
  const walk = (id: 'benny' | 'cole' | 'abe', t0: number, t1: number, to: { x: number; z: number; heading: number }, strafe = false) => {
    const c = at[id];
    b.move(id, t0, c.x, c.z, c.heading);
    b.move(id, t1, to.x, to.z, to.heading, undefined, strafe);
    at[id] = { ...to };
  };
  /** Angguk kecil pendengar. */
  const nod = (id: DeCastId, t: number) => {
    A(id, t, undefined, undefined, undefined, -11);
    A(id, t + 0.45, undefined, undefined, undefined, S[id].pitch ?? 0);
  };

  const BENNY_UP = { x: 922.95, z: 31.0, heading: 95 }; // berdiri menghadap Cole
  const BENNY_UP2 = { x: 923.5, z: 30.98, heading: 95 }; // maju setengah langkah (≥ 0.5 m agar terbaca)
  const COLE_PACE = { x: 925.55, z: 30.85, heading: 100 }; // membelakangi, mondar-mandir

  // Abe pindah-pindah menyikat di sepanjang badan kuda selama obrolan awal; Walt sesekali bergeser dalam tidurnya
  walk('abe', 18.0, 19.6, { x: 928.82, z: 28.05, heading: -90 }, true);
  walk('abe', 38.0, 39.4, { x: 928.82, z: 29.0, heading: -95 }, true);
  walk('abe', 56.0, 57.5, { x: 928.8, z: 28.35, heading: -88 }, true);
  A('walt', 38.5, 'doze', 'neutral', 7, -35);
  A('walt', 72.0, 'doze', 'neutral', -5, -42);
  A('walt', 104.0, 'doze', 'neutral', 3, -38);

  // Cole melirik kaki Benny sebelum bertanya
  A('cole', 2.6, 'idle', 'neutral', -4, -23);
  A('cole', 4.1, 'idle', 'smirk', 2, -9);
  say('cole', 'Ben, sepatu lu ke mana?', { gap: 0.6, pose: 'idle', expr: 'smirk', pitch: -7 });
  // Benny melempar koin tinggi, santai
  say('benny', 'Investasi.', { gap: 0.5, pose: 'coin', expr: 'smirk' });
  say('cole', 'Investasi ke siapa?', { pose: 'eat', expr: 'neutral' });
  {
    const l = say(
      'benny',
      'Ke awak kapal uap semalem... Dia lagi mabuk, ceritanya ngelantur ke mana-mana. Pas nyampe bagian yang penting, dia nggak mau lanjut kalau gue nggak kasih sepatu gue.',
      { gap: 0.5, expr: 'smile' },
    );
    // menunjuk ke arah dermaga (timur) waktu cerita kapal, lalu kembali ke Cole
    A('benny', l.t + 0.8, 'idle', 'smile', -22, 4);
    A('benny', l.t + 1.3, 'point', 'smile', -18);
    A('benny', l.t + 2.8, 'idle', 'smile', 4);
    A('benny', l.t + 6.6, 'shrug', 'smirk', 0);
    A('benny', l.t + 7.8, 'talk', 'smirk', 0);
    nod('cole', l.t + 3.6);
    A('cole', l.t + 5.0, 'listen', 'serious', 3, -5);
  }
  {
    const l = say('cole', 'Jadi lu rela nggak pakai sepatu cuma buat dengerin cerita orang mabuk?', { gap: 0.7, pose: 'point', expr: 'smirk' });
    A('cole', l.t + 0.1, 'point', 'smirk', 0, -18); // menunjuk kaki telanjang Benny
    A('cole', l.t + 1.6, 'talk', 'smirk', 0, 0);
  }
  {
    // Benny bangkit dari peti, maju selangkah ke Cole — makin ngotot
    A('benny', T - 0.45, 'idle', 'serious', 3, -14);
    setRest('benny', T + 0.05, { seat: undefined, rest: 'idle', expr: 'serious' });
    walk('benny', T + 0.9, T + 2.0, BENNY_UP);
    const l = say('benny', 'Bukan cerita sembarangan, Col. dia ngasi tau gue tentang Dead Eye yang asli... bukan yang dijual di pasar yg efeknya sekali lewat doang.', {
      gap: 0.35,
      expr: 'serious',
    });
    A('benny', l.t + 3.2, 'hold', 'serious', 2, -4); // tahan koin, tunggu Cole percaya
    A('benny', l.t + 5.0, 'talk', 'serious', 0);
    A('cole', l.t + 1.0, 'idle', 'neutral', 0, 4);
    A('cole', l.t + 4.2, 'fold', 'serious', -5, -4);
  }
  say('cole', 'Asli gimana maksudlu?', { gap: 0.5, pose: 'fold', expr: 'serious', after: 'fold' });
  S.cole.rest = 'eat';
  {
    const l = say('benny', 'Lah... yang di pasar kan efeknya cuma sebentar bodoh! klo yang ini, dia sekali minum pasti lgsung kebawa terus sampai mati bodoh!', {
      gap: 0.3,
      pose: 'shrug',
      expr: 'angry',
      afterExpr: 'neutral',
    });
    A('benny', l.t + 1.3, 'talk', 'angry', 0);
    walk('benny', l.t + 2.6, l.t + 3.3, BENNY_UP2, true);
    A('benny', l.t + 4.6, 'hips', 'angry', 0);
    A('benny', l.t + 6.2, 'talk', 'angry', 0);
  }
  {
    // Cole menantang di tempat, tangan di pinggang (Benny sudah maju ke depannya)
    const l = say('cole', 'Kalau barang kek gitu beneran ada, kenapa orang yang tahu malah nuker ceritanya sama sepatu, lu idiot apa gmn ben, anjg?', {
      gap: 0.6,
      pose: 'hips',
      expr: 'angry',
    });
    A('cole', l.t + 2.4, 'talk', 'angry', 0);
    A('cole', l.t + 5.2, 'point', 'angry', 0);
    // Benny mundur setengah langkah
    walk('benny', l.t + 4.8, l.t + 5.5, BENNY_UP, true);
  }
  {
    const l = say('benny', 'Ga gitu tolol. dia itu juga sebenernya nyari, udh nyari 10 taun ga dapet dapet, dah nyerah lah pasti. bodo lu. anjng.', {
      gap: 0.25,
      pose: 'point',
      expr: 'angry',
    });
    A('benny', l.t + 1.2, 'idle', 'serious', 6, -5);
    A('cole', l.t + 2.1, 'listen', 'serious', -11, -7);
    A('benny', l.t + 4.2, 'shrug', 'smirk', 3);
    A('benny', l.t + 5.4, 'idle', 'serious', 0);
  }
  {
    // Cole berbalik, mondar-mandir sambil mengangkat tangan
    const t0 = T + 0.4;
    walk('cole', t0, t0 + 1.8, COLE_PACE);
    const l = say('cole', 'Sepuluh tahun nyari nggak ketemu???....., terus lu pikir kita bisa. babi!?', { gap: 0.5, pose: 'shrug', expr: 'surprise', afterExpr: 'serious' });
    A('cole', l.t + 1.4, 'talk', 'surprise', 0);
    walk('cole', l.end - 0.6, l.end + 0.6, { ...COLE_PACE, heading: -100 }); // berbalik lagi ke Benny
  }
  {
    // Benny kembali duduk di petinya sambil membalas santai
    // gestur bicara kecil (bukan angkat bahu lebar): Benny berdiri tepat di samping palang & kuda
    const l = say('benny', 'Lah, wong dia nyarinya sendirian kok... mikir lah', { gap: 0.35, pose: 'talk', expr: 'smirk', afterExpr: 'smirk', noAfter: true });
    // berbalik menghadap peti → jalan maju ke peti → berbalik lagi menghadap Cole → duduk (tidak berjalan mundur)
    const toSeat = (Math.atan2(P.benny.x - BENNY_UP.x, P.benny.z - BENNY_UP.z) * 180) / Math.PI;
    A('benny', l.t + 0.2, 'idle', 'smirk', 0); // angkat bahu selesai sebelum berbalik → tangan tidak menyapu palang/kuda
    walk('benny', l.t + 0.2, l.t + 0.6, { ...BENNY_UP, heading: toSeat });
    walk('benny', l.t + 0.6, l.t + 1.45, { x: P.benny.x, z: P.benny.z, heading: toSeat });
    walk('benny', l.t + 1.5, l.t + 2.0, P.benny);
    setRest('benny', l.t + 2.05, { seat: 0.5, rest: 'coin', expr: 'smirk' });
  }

  // koin jatuh dari tangan Benny → ia membungkuk memungutnya
  const tDrop = T + 1.4;
  A('benny', tDrop - 0.25, 'idle', 'neutral', -7, -12);
  setRest('benny', tDrop, { prop: undefined, rest: 'idle', expr: 'surprise', pitch: -24 });
  A('benny', tDrop + 0.35, 'inspect', 'neutral', -9, -32);
  setRest('benny', tDrop + 1.9, { prop: 'coin', rest: 'idle', expr: 'smirk', pitch: 0 });

  // Cole diam berpikir sambil menggigit apel, lalu menyuapkan sisanya ke kuda Abe (dari trotoar, menjulur di atas palang)
  const tThink = T + 0.3;
  A('cole', tThink, 'eat', 'serious', 0, -6);
  const feedSpot = { x: 927.75, z: 30.38 };
  const tWalkFeed = tThink + 2.4;
  walk('cole', tWalkFeed, tWalkFeed + 1.9, { ...feedSpot, heading: 160 });
  A('cole', tWalkFeed + 2.0, 'feed', 'smirk');
  // Abe berhenti menyikat, menoleh
  A('abe', tWalkFeed + 1.65, 'brush', 'neutral', 19, -3);
  A('abe', tWalkFeed + 2.4, 'idle', 'surprise', 48, 5);
  T = tWalkFeed + 2.8;
  say('abe', 'Eh eh... jangan dikasih apel mulu napa, Col... ntar dia ga mau makan rumput lagi, emang lu mau nyabutin rumput buat dia?', {
    gap: 0.2,
    pose: 'talk',
    expr: 'serious',
    head: 35,
    after: 'brush',
    afterExpr: 'neutral',
  });
  S.abe.head = 4;
  // apel habis dimakan kuda; Cole kembali ke dekat Benny sambil bicara
  setRest('cole', T - 2.2, { prop: undefined, rest: 'idle', expr: 'smirk' });
  const coleBack = { x: 924.35, z: 31.0, heading: -78 };
  walk('cole', T + 0.1, T + 2.4, coleBack);
  say('cole', 'Iya iya... terus barangnya disimpen di mana, Ben?', { gap: 0.3, expr: 'neutral' });
  say('benny', 'Di bukit Pinecrest... cuma itu doang yang dia tau.', { gap: 0.6, pose: 'shrug', expr: 'neutral' });
  say('cole', "Bukit segede gitu?!... petunjuknya cuma 'di bukit'??... lu ditipu, bego.", { gap: 0.4, pose: 'hips', expr: 'surprise', afterExpr: 'smirk' });
  // Abe berganti memeriksa kaki depan kudanya (jongkok)
  walk('abe', T - 1.5, T + 0.4, { x: 929.0, z: 29.37, heading: -112 });
  setRest('abe', T + 0.5, { prop: undefined, rest: 'hoof', head: 0 });
  say('benny', 'Ya ga cuma itu lah... ada satu lagi. Katanya yang nyimpen itu orang sana sendiri... bukan pendatang.', { gap: 0.35, expr: 'serious' });
  // Cole berjongkok gaya koboi sambil berpikir, sejajar dengan Benny yang duduk
  setRest('cole', T + 0.3, { rest: 'squat', expr: 'serious' });
  say('cole', 'Hmm..... klo gue orang sana, terus punya barang semahal itu... gue ga bakal nyimpen di gua sih.', {
    gap: 0.9,
    pose: 'squat',
    expr: 'serious',
  });
  say('benny', 'Terus di mana dong?', { gap: 0.3, expr: 'neutral' });
  say('cole', 'Ya di tempat yang tiap hari dilewatin orang lah... justru di situ ga ada yang kepikiran nyari, bodoh.', { gap: 0.4, pose: 'squat', expr: 'smirk' });
  say('abe', 'Kek orang naro kunci rumah di bawah keset...', { gap: 0.5, pose: 'hoof', expr: 'neutral', after: 'hoof' });
  // Cole bangkit sambil menunjuk Abe
  setRest('cole', T + 0.05, { rest: 'idle', expr: 'neutral' });
  say('cole', 'Nah! Itu dia.', { gap: 0.25, pose: 'point', expr: 'smile', head: 30, afterExpr: 'neutral' });
  say('benny', 'Jadi... kita nyari keset??', { gap: 0.4, expr: 'surprise' });
  say('cole', 'Bukan keset, tolol... kita butuh orang sana yang hafal bukit itu.', { gap: 0.35, pose: 'talk', expr: 'serious' });

  /* ═════════ 2. WALT MENYELA ═════════ */
  // topi diangkat dari muka (kepala tegak), lengan masih terlipat
  const tWake = T + 0.9;
  A('walt', tWake - 0.6, 'doze', 'neutral', 14, -29);
  setRest('walt', tWake, { pitch: -4, head: 38, expr: 'neutral' });
  const toWalt = (at: { x: number; z: number; heading: number }) => headTo(at, P.walt);
  T = tWake + 0.5;
  const interruption = say('walt', 'Kalian klo ngomongin begituan... emang selalu sekenceng ini ya?', { gap: 0.2, pose: 'doze', expr: 'smirk', after: 'doze', head: 58 });
  // Suara datang dari luar frame. Benny membeku lebih dulu, Cole baru memutar badan.
  A('benny', interruption.t + 0.22, 'idle', 'surprise', toWalt(P.benny), 4);
  A('cole', interruption.t + 0.48, 'idle', 'neutral', toWalt(coleBack));
  const colePivot = { ...coleBack, heading: 49 };
  walk('cole', interruption.t + 0.75, interruption.t + 1.8, colePivot);
  A('cole', interruption.t + 1.45, 'listen', 'serious', headTo(colePivot, P.walt));
  say('benny', 'Lah?!... lu dari tadi ga tidur, Walt?', { gap: 0.25, expr: 'surprise', head: toWalt(P.benny) });
  // Walt bangkit dari bangku sambil menjawab
  const s1 = say('walt', 'Gue ga pernah bisa tidur di bangku...', { gap: 0.4, pose: 'idle', expr: 'neutral', noAfter: true, head: 60 });
  A('walt', s1.t + 0.24, 'idle', 'neutral', 32, -11);
  setRest('walt', s1.t + 0.8, { seat: undefined, rest: 'idle', head: 0, pitch: 0 });
  const waltStop = { x: 926.7, z: 31.75, heading: -95 };
  b.move('walt', s1.end + 0.1, P.walt.x, P.walt.z, P.walt.heading);
  b.move('walt', s1.end + 3.6, waltStop.x, waltStop.z, waltStop.heading);
  T = s1.end + 3.3;
  A('benny', T, 'coin', 'neutral', headTo(P.benny, waltStop));
  // Cole memutar badan menghadap Walt (langkah kecil menyamping), bukan cuma menoleh
  const coleToWalt = { x: 924.6, z: 31.25, heading: 70 };
  b.move('cole', T - 0.6, colePivot.x, colePivot.z, colePivot.heading);
  b.move('cole', T + 0.4, coleToWalt.x, coleToWalt.z, coleToWalt.heading, undefined, true);
  A('cole', T, 'idle', 'neutral', 0);
  S.benny.head = 0;
  S.benny.expr = 'neutral';
  S.cole.expr = 'neutral';
  say('walt', '...dan kebetulan, gue kenal orang sana yang hafal bukit itu.', { gap: 0.4, expr: 'neutral' });
  // Abe berdiri dari jongkok, ikut mendengar
  setRest('abe', T - 1.2, { rest: 'idle', head: 0 });
  b.move('abe', T - 1.0, 929.0, 29.37, -112);
  b.move('abe', T + 0.6, 928.85, 29.05, -60);
  say('cole', 'Serius lu?... siapa?', { gap: 0.5, pose: 'idle', expr: 'surprise', afterExpr: 'serious' });
  // Walt sudah berjalan ke kudanya sambil bicara (memutar ujung timur palang)
  const wTalk = say('walt', 'Jangan di sini lah... gue belom makan dari pagi, ceritanya juga panjang. Ke rumah gue aja di Redrock, ngobrolnya di sana.', {
    gap: 0.4,
    pose: 'idle',
    expr: 'neutral',
  });
  const wMount = mountSpot(TIED.waltH);
  A('walt', wTalk.t + 1.65, 'idle', 'serious', -40, -3);
  A('benny', wTalk.t + 2.75, 'idle', 'neutral', headTo(P.benny, coleToWalt));
  A('cole', wTalk.t + 3.1, 'idle', 'neutral', 62, -9);
  A('cole', wTalk.t + 4.65, 'listen', 'serious', 4);
  b.move('walt', wTalk.t + 2.2, waltStop.x, waltStop.z, waltStop.heading);
  b.move('walt', wTalk.t + 5.0, 932.1, 31.0, 160);
  b.move('walt', wTalk.t + 7.6, 931.62, 29.5, -10); // di kepala kuda: melepas tali
  A('walt', wTalk.t + 7.7, 'hold', 'neutral');
  say('abe', 'Redrock?... jauh loh itu, Walt.', { gap: 0.5, pose: 'idle', expr: 'neutral' });
  const wLast = say('walt', 'Ya makanya kita bawa kuda, Abe.', { gap: 0.4, pose: 'hold', expr: 'smirk', after: 'hold' });

  /* ═════════ 3. BERSIAP & NAIK KUDA ═════════ */
  // Walt: lepas tali → ke sisi kiri → naik
  const tW = Math.max(wLast.end, wTalk.t + 9.2);
  b.move('walt', tW, 931.62, 29.5, -10);
  b.move('walt', tW + 1.6, wMount.x, wMount.z, 0);
  setRest('walt', tW + 1.6, { rest: 'idle' });
  b.mount('walt', 'waltH', tW + 2.0, 'standing');

  // Abe: simpan sikat, lepas tali, naik
  const tA = tW + 0.6;
  b.move('abe', tA, 928.85, 29.05, -60);
  b.move('abe', tA + 1.3, 928.62, 29.5, -10);
  A('abe', tA + 1.35, 'hold', 'neutral');
  const aMount = mountSpot(TIED.abeH);
  b.move('abe', tA + 2.6, 928.62, 29.5, -10);
  b.move('abe', tA + 3.8, aMount.x, aMount.z, 0);
  A('abe', tA + 3.8, 'idle', 'neutral');
  b.mount('abe', 'abeH', tA + 4.2, 'standing');

  // Cole: memutar ujung timur palang depan ke kepala kudanya
  const tC = tW + 1.4;
  b.move('cole', tC, coleToWalt.x, coleToWalt.z, coleToWalt.heading);
  b.move('cole', tC + 2.3, 926.0, 30.7, 170);
  b.move('cole', tC + 3.6, 925.62, 29.5, -10);
  A('cole', tC + 3.65, 'hold', 'neutral');
  const cMount = mountSpot(TIED.coleH);
  b.move('cole', tC + 4.8, 925.62, 29.5, -10);
  b.move('cole', tC + 6.0, cMount.x, cMount.z, 0);
  A('cole', tC + 6.0, 'idle', 'neutral');
  b.mount('cole', 'coleH', tC + 6.4, 'standing');

  // Benny: koin dikantongi, bangkit, memutar ujung barat palang (tanpa sepatu: langkah hati-hati)
  const tB = tW + 2.4;
  A('benny', tB - 0.7, 'hold', 'serious', -8, -20);
  setRest('benny', tB, { seat: undefined, prop: undefined, rest: 'idle', expr: 'neutral', head: 0 });
  b.move('benny', tB + 0.9, P.benny.x, P.benny.z, P.benny.heading);
  b.move('benny', tB + 3.4, 920.95, 30.2, -150);
  b.move('benny', tB + 5.0, 922.62, 29.5, 10);
  A('benny', tB + 5.05, 'hold', 'neutral');
  const bMount = mountSpot(TIED.bennyH);
  b.move('benny', tB + 6.3, 922.62, 29.5, 10);
  b.move('benny', tB + 7.6, bMount.x, bMount.z, 0);
  A('benny', tB + 7.6, 'idle', 'neutral');
  const tBM = tB + 8.0;
  b.mount('benny', 'bennyH', tBM, 'standing');
  T = tBM + 1.6;
  say('benny', 'Anjir... dingin banget ternyata pijakan pelana klo ga pake sepatu...', { gap: 0.2, pose: 'idle', expr: 'surprise', head: 18, pitch: -25 });
  say('abe', 'Itu namanya investasi, Ben.', { gap: 0.45, pose: 'idle', expr: 'smirk' });

  /* ═════════ 4. KELUAR KOTA: mundur dari palang → barisan → jalan santai ═════════ */
  // titik kumpul di boulevard (menghadap barat): Walt & Cole depan, Benny & Abe di belakang
  const STAGE = {
    waltH: { x: 917.0, z: 21.4 },
    coleH: { x: 917.4, z: 23.7 },
    bennyH: { x: 921.6, z: 21.7 },
    abeH: { x: 922.4, z: 24.1 },
  };
  const back = (h: keyof typeof TIED, t: number, stage: { x: number; z: number }) =>
    route(b, h, t, [TIED[h].x, TIED[h].z], [
      [TIED[h].x - 0.6, 25.4, 1.1],
      [stage.x + 2.0, stage.z, 1.6],
      [stage.x, stage.z, 1.2],
    ]);
  back('waltH', tW + 4.6, STAGE.waltH);
  back('abeH', tA + 6.8, STAGE.abeH);
  back('coleH', tC + 9.0, STAGE.coleH);
  const bStage = back('bennyH', tBM + 2.6, STAGE.bennyH);
  const tDep = bStage[bStage.length - 1] + 1.2;

  // lajur (z) tiap kuda di jalan gurun; titik curi start balapan
  const LANE = { waltH: 21.3, coleH: 23.7, bennyH: 21.7, abeH: 24.1 };
  const X_RACE = 828; // perkiraan posisi Benny saat menggebrak (±10% jarak ke kota)
  // jalan di boulevard, trot setelah gapura (tanpa berhenti); waktu curi start ditentukan dialog
  // tiap kuda punya langkah sendiri (tidak seragam): kecepatan & lajur sedikit berbeda, lajur bergeser pelan
  const GAIT = { waltH: [1.9, 3.4, 0.0], coleH: [1.95, 3.45, 0.35], bennyH: [1.88, 3.36, -0.3], abeH: [1.85, 3.32, 0.25] } as const;
  const casual = (h: keyof typeof LANE, lag: number): number[] => {
    const [w, tr, wob] = GAIT[h];
    return route(b, h, tDep + lag, [STAGE[h].x, STAGE[h].z], [
      [903, LANE[h], w],
      [888, LANE[h] + wob * 0.5, tr],
      [850, LANE[h] - wob, tr],
      [800, LANE[h] + wob * 0.6, tr],
      [640, LANE[h], tr],
    ], 0, tr);
  };
  const tmW = casual('waltH', 0);
  casual('coleH', 0.15);
  casual('bennyH', 0.6);
  casual('abeH', 0.8);
  // dialog sambil jalan, mulai begitu kuda bergerak
  T = tDep + 1.2;
  say('cole', 'Walt... orang yang lu kenal itu siapa sih?', { gap: 0, pose: 'idle', expr: 'neutral', head: -38 });
  const ezra = say('walt', 'Namanya Ezra... udah dua puluh taun dia tinggal di bukit itu, dan ga pernah turun sekali pun.', { gap: 0.5, pose: 'idle', head: 33 });
  A('walt', ezra.t + 2.8, 'idle', 'serious', 4);
  A('benny', ezra.t + 3.6, 'idle', 'neutral', 13, 6);
  say('benny', 'Hah?... kok ga pernah turun?', { gap: 0.4, pose: 'idle', expr: 'surprise' });
  say('walt', 'Kakinya tinggal satu... jalan turunnya curam.', { gap: 0.6, pose: 'idle', expr: 'serious' });
  say('benny', 'Oh...', { gap: 0.6, pose: 'idle', expr: 'sad', head: 6, pitch: -14 });
  say('cole', 'Berarti... siapa pun yang naik turun bukit itu dua puluh taun terakhir, dia pasti liat dong.', { gap: 0.9, pose: 'idle', expr: 'serious' });
  const wEnd = say('walt', 'Makanya gue bilang... ceritanya panjang.', { gap: 0.5, pose: 'idle', expr: 'smirk' });

  /* ═════════ 5. BALAPAN ═════════ */
  // Benny pelan-pelan maju ke depan rombongan (canter ringan) sejak Walt menutup ceritanya, lalu menggebrak
  const tDrift = wEnd.t;
  b.ride('bennyH', tDrift, 640, LANE.bennyH + 0.4, 5.4, false, 5.4);
  const sneak = say('benny', 'Eh... eh eh, kuda gue kayaknya pengen lari nih...', { gap: 1.0, pose: 'idle', expr: 'smirk', head: 44 });
  A('benny', sneak.end - 0.6, 'idle', 'smirk', 0, -5);
  A('cole', sneak.t + 1.1, 'idle', 'serious', -26);
  say('cole', 'Ben... jangan dulu, Ben—', { gap: 0.3, pose: 'idle', expr: 'serious' });
  const tRace = T + 0.1;

  // jalur balapan: jalan gurun lurus (z ±22.5) → tanjakan timur Jembatan Besar (x 190) → dek
  const G = 16.5;
  // profil kecepatan diselaraskan lewat simulasi kinematik: Benny (tanpa sepatu = tanpa taji) cepat di awal lalu kudanya
  // mengendur; Cole stabil; Abe paling deras setelah ngedumel; Walt menyimpan tenaga lalu menyalip di ±300 m terakhir.
  const bennyRace: Leg[] = [
    [661, 22.2, 15.6],
    [470, 22.3, 11.6],
    [418, 22.4, 8.0], // ditipu Abe: menunduk melihat kaki kuda, melambat
    [300, 22.6, 12.8],
    [204, 23.2, 12.8],
    [186, 24.6, 6.0],
    [168, 25.2, 5.4], // menyusul sampai berjajar dengan yang lain
    [140, 25.2, 5.2],
    [124, 25.0, 3.6],
    [110, 25.0, 3.4],
    [40, 24.8, 3.4],
  ];
  const tb = route(b, 'bennyH', tRace, [X_RACE, LANE.bennyH + 0.4], bennyRace, 5.4, 3.4);
  T = tRace;
  say('benny', 'Gue ga bisa nahan diaaa!... bukan salah gueee!', { gap: 0, pose: 'idle', expr: 'smirk' });
  // Cole menggebrak hampir seketika, baru berteriak
  const coleRace: Leg[] = [
    [450, 23.9, 14.4],
    [300, 23.9, 14.0],
    [204, 23.9, 14.0],
    [186, 23.6, 6.0],
    [170, 23.4, 3.7],
    [134, 23.4, 3.45],
    [110, 23.4, 3.4],
    [40, 23.2, 3.4],
  ];
  const tc = route(b, 'coleH', tRace + 1.6, [X_RACE + 1, LANE.coleH], coleRace, TROT, 3.4);
  say('cole', 'Curang lu, anjing!', { gap: 0.2, pose: 'idle', expr: 'angry' });
  // Abe ngedumel dulu, memacu di tengah omelannya
  const abeLine = say('abe', 'Kuda gue baru makan apel dari lu, Col!... klo dia muntah, lu yang bersihin!', { gap: 0.2, pose: 'idle', expr: 'angry' });
  const abeRace: Leg[] = [
    [400, 20.8, 16.5],
    [330, 20.8, 14.6],
    [204, 21.4, 14.2],
    [186, 21.8, 6.0],
    [168, 21.7, 4.0],
    [134, 21.7, 3.5],
    [110, 21.7, 3.4],
    [40, 21.6, 3.4],
  ];
  const ta = route(b, 'abeH', tRace + 6.5, [X_RACE + 10, LANE.abeH], abeRace, TROT, 3.4);
  void abeLine;
  say('benny', 'Yang nyampe terakhir... jaga kuda nanti malem yaa!!', { gap: 0.2, pose: 'idle', expr: 'smirk' });
  // Walt menunggu dua tarikan napas, menyusul santai lalu menyalip semua di ratusan meter terakhir
  const waltRace: Leg[] = [
    [600, 25.2, 15.6],
    [204, 22.6, G],
    [186, 20.4, 6.0],
    [170, 20.2, 3.4],
    [134, 20.2, 3.35],
    [110, 20.3, 3.35],
    [40, 20.4, 3.35],
  ];
  const tw = route(b, 'waltH', tRace + 7.4, [X_RACE - 3, LANE.waltH], waltRace, TROT, 3.35);
  void tc;
  void tw;
  void tmW;

  // tipuan Abe: berteriak saat mendekat dari belakang; Benny menunduk & melambat; Cole lalu Abe menyalip
  A('cole', tRace + 21.0, 'idle', 'smirk');
  T = tRace + 23.3;
  say('abe', 'BEN!... coba liat kaki kiri belakang kuda lu!', { gap: 0, pose: 'idle', expr: 'serious' });
  const trick = say('benny', 'Hah?!... kenapa?!... ada apaan?!', { gap: 0.3, pose: 'idle', expr: 'fear', head: 30 });
  A('benny', trick.t + 0.33, 'idle', 'fear', 61, -32);
  A('benny', trick.end - 0.35, 'idle', 'surprise', 42, -13);
  T = Math.max(T, tRace + 28.6);
  say('abe', 'Ga ada apa-apa kok.', { gap: 0.2, pose: 'idle', expr: 'smirk' });
  say('benny', 'ABEEE!... bangsat lu!', { gap: 0.25, pose: 'idle', expr: 'angry' });

  /* ═════════ 6. MENYEBERANGI JEMBATAN SAMBIL NGOBROL (tetap berkuda, berjajar, trot) ═════════ */
  // waktu TERUKUR (sampling): Benny tiba di tanjakan timur (x 186) ±tRace+54
  void tb;
  void ta;
  T = tRace + 54.5;
  say('benny', 'Itu curang, Abe... sumpah itu curang.', { gap: 0.3, pose: 'idle', expr: 'angry', head: -49 });
  say('abe', 'Lah... lu sendiri lari duluan sebelum ada yang setuju.', { gap: 0.4, pose: 'idle', expr: 'smirk', head: 36 });
  say('benny', 'Ya itu beda lah!', { gap: 0.2, pose: 'idle', expr: 'angry' });
  say('cole', 'Bedanya di mana, tolol?', { gap: 0.35, pose: 'idle', expr: 'smirk' });
  say('benny', 'Ya tadi kan... kuda gue yang mau lari... bukan gue...', { gap: 0.5, pose: 'idle', expr: 'sad' });
  const verdict = say('walt', 'Jadi... siapa yang nyampe terakhir?', { gap: 0.7, pose: 'idle', expr: 'smirk', head: 44 });
  A('cole', verdict.t + 0.7, 'idle', 'smirk', 39);
  A('abe', verdict.t + 1.25, 'idle', 'smile', 46);
  A('benny', verdict.end - 0.3, 'idle', 'neutral', 0, -16);
  const admit = say('benny', 'Iya, iya... nanti malem gue yang jaga kuda... puas lu pada?', { gap: 1.4, pose: 'idle', expr: 'sad', head: -30, pitch: -9 });
  A('benny', admit.t + 1.8, 'idle', 'smirk', -39, 3);
  A('benny', admit.end + 0.4, 'idle', 'neutral', 0);
  A('abe', admit.end, 'idle', 'smile', 0);
  A('cole', admit.end + 0.6, 'idle', 'neutral', 0);
  A('walt', admit.end + 0.85, 'idle', 'neutral', 0);
  const tEnd = T + 4.0;

  /* ═════════ FIGURAN: kota hidup ═════════ */
  // dua tuan mengobrol di bawah galeri hotel (seberang jalan), bergantian bicara
  deCast(b, 'gentA', { x: 929.2, z: 12.0, heading: 90 });
  deCast(b, 'gentB', { x: 930.6, z: 12.1, heading: -95 });
  for (let t = 0, i = 0; t < tDep + 10; t += 3.4 + ((i * 1.7) % 2.3), i++) {
    const talkA = i % 2 === 0;
    b.act('gentA', t, talkA ? 'talk' : i % 3 === 0 ? 'fold' : 'listen', talkA ? 'smile' : 'neutral', 0);
    b.act('gentB', t + 0.2, talkA ? (i % 4 === 1 ? 'hips' : 'listen') : 'talk', talkA ? 'neutral' : 'smirk', 0);
  }
  // ibu & anak menyusuri trotoar seberang dari timur ke barat, berhenti sebentar di depan etalase
  deCast(b, 'mom', { x: 958.0, z: 13.7, heading: -90 });
  deCast(b, 'kid', { x: 958.9, z: 13.2, heading: -90 });
  b.move('mom', 3.0, 958.0, 13.7, -90);
  b.move('kid', 3.0, 958.9, 13.2, -90);
  b.move('mom', 24.0, 935.0, 13.75, -90);
  b.move('kid', 23.6, 935.8, 13.15, -90);
  b.act('mom', 24.2, 'idle', 'smile', 50);
  b.act('kid', 24.0, 'point', 'smile', 60);
  b.move('mom', 30.0, 935.0, 13.75, -90);
  b.move('kid', 29.6, 935.8, 13.15, -90);
  b.act('mom', 30.0, 'idle', 'neutral', 0);
  b.act('kid', 29.8, 'idle', 'neutral', 0);
  b.move('mom', 58.0, 906.0, 13.8, -90);
  b.move('kid', 57.2, 906.9, 13.2, -90);
  b.act('mom', 58.2, 'idle', 'neutral', 30);
  // si anak lari menyeberang melihat kuda-kuda tertambat, ibunya memanggil, ia lari kembali
  b.move('kid', 63.0, 906.9, 13.2, -90);
  b.move('kid', 68.0, 918.3, 28.3, 160);
  b.act('kid', 68.1, 'point', 'smile', -30);
  b.act('kid', 70.5, 'idle', 'smile', -10);
  b.act('mom', 64.0, 'idle', 'surprise', 60);
  b.act('mom', 73.0, 'wave', 'angry', 55);
  b.act('kid', 74.2, 'idle', 'sad', 0);
  b.move('kid', 74.6, 918.3, 28.3, 160);
  b.move('kid', 79.6, 907.2, 13.6, -30);
  b.act('mom', 79.8, 'idle', 'neutral', 20);
  b.move('mom', 82.0, 906.0, 13.8, -90);
  b.move('kid', 81.6, 907.2, 13.6, -30);
  b.move('mom', 96.0, 893.0, 14.5, -100);
  b.move('kid', 95.6, 893.8, 13.9, -100);
  // pejalan kaki di trotoar belakang Benny & Cole (yang tidak bicara melirik sebentar)
  deCast(b, 'walkerA', { x: 910.5, z: 32.4, heading: 90 });
  b.move('walkerA', 24.0, 910.5, 32.4, 90);
  b.move('walkerA', 52.0, 947.0, 32.45, 90);
  b.move('walkerA', 70.0, 962.0, 31.5, 100);
  deCast(b, 'walkerB', { x: 949.0, z: 32.45, heading: -90 });
  b.move('walkerB', 88.0, 949.0, 32.45, -90);
  b.act('walkerB', 88.0, 'hold', 'neutral', 0);
  b.move('walkerB', 116.0, 912.0, 32.4, -90);
  b.move('walkerB', 128.0, 899.0, 27.0, -120);
  b.move('walkerB', 150.0, 880.0, 22.0, -95);
  // pemilik toko berdiri di depan pintunya, sesekali melihat ke jalan
  deCast(b, 'keeper', { x: 936.0, z: 33.15, heading: 185, pose: 'fold' });
  for (let t = 0, i = 0; t < tDep + 20; t += 5.5 + (i % 3), i++) b.act('keeper', t, i % 4 === 2 ? 'hips' : 'fold', 'neutral', [0, -40, 25, -15][i % 4]);
  // pengelana datang dari gurun, jalan santai masuk kota
  deCast(b, 'riderIn', { x: 858, z: 20.2, heading: 90 });
  deHorse(b, 'riderInH', { x: 858, z: 20.2, heading: 90 }, 'riderIn');
  route(b, 'riderInH', 1.0, [858, 20.2], [[897, 20.0, WALK], [1012, 20.0, WALK]]);
  // kurir keluar kota lebih dulu (trot), di lajur paling selatan
  deCast(b, 'riderOut', { x: 968, z: 25.0, heading: -90 });
  deHorse(b, 'riderOutH', { x: 968, z: 25.0, heading: -90 }, 'riderOut');
  route(b, 'riderOutH', 12.0, [968, 25.0], [[900, 27.4, TROT], [860, 27.8, TROT], [300, 28.0, 3.8]]);
  // penambang tua berpapasan dengan rombongan di jalan gurun (masuk kota)
  deCast(b, 'oldTimer', { x: 812, z: 26.4, heading: 90 });
  deHorse(b, 'oldTimerH', { x: 812, z: 26.4, heading: 90 }, 'oldTimer');
  route(b, 'oldTimerH', Math.max(1, tmW[1] - 6), [812, 26.4], [[893, 26.6, 1.8], [925, 26.6, 1.8], [960, 25.6, 1.8]]);

  shootDE01S01(b, LN, { tDrop, tWalkFeed, tWake, tW, tA, tC, tBM, tDep, tRace, tEnd });

  return b.build(tEnd, {
    aspect: '2.39:1',
    mood: 'frontier',
    // pandangan kerja awal di gapura
    workEye: [914.5, 3.2, 22.0],
    workTarget: [925.0, 1.1, 30.0],
    summary:
      'Gapura Port Belle Rive: obrolan soal Dead Eye → Walt mengajak ke rumahnya di Redrock → naik kuda → jalan santai → Benny curi start balapan → finis di Jembatan Besar Redrock.',
  });
}
