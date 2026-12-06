/**
 * S01 — COLD OPEN: Kabur dari Benteng Redrock (Wild West · Episode 1 "Peti yang Terlalu Ringan").
 *
 * Nora mengendap menyusuri pagar Fort Redrock membawa tas; penjaga di menara gerbang tidak melihatnya sampai ia keluar
 * gerbang. Penjaga menggertak, Nora lari & naik kuda sambil berlari. Jack dan dua penunggang geng naik kuda sambil
 * berlari dan mengejar: baku tembak sambil berpacu di Ngarai Redrock (satu penunggang tumbang), penunggang kedua
 * menyusul di Jembatan Besar lalu kudanya berdiri ketakutan, Jack menembak dari dek. Nora tiba di kandang kuda kota,
 * bersembunyi bersama Toby di belakang kandang saat Jack melintas.
 *
 * Semua waktu = detik scene. Kuda berpacu memakai target jauh (pathfinding) agar TIDAK mengerem di tengah jalan.
 */
import manifest from '../../../scripts/tts/ww_ep01.manifest.json';
import { SceneBuilder, type VoiceManifest } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import { BARN_STALL_HORSES, cast, horse, type SceneEndState } from './cast';

/** Titik akhir S01 — S02 dimulai tepat dari sini (objek yang sama, kontinu). */
export const S01_END: SceneEndState = {
  actors: {
    nora: { x: -127.8, z: -3.3, heading: 90, pose: 'hold', expression: 'tense' },
    toby: { x: -126.4, z: -2.0, heading: 90, pose: 'hold', expression: 'fear' }, // mengintip di celah dua daun pintu
  },
  horses: {
    noraH: { x: -131.8, z: -2.05, heading: -90 },
  },
};

/** Gallop penuh = batas atas playtest (engine.ts 11.5…16.5 m/s). Pengejar sedikit lebih lambat (kuda berbeda). */
/** Toby menyapu jerami di depan pintu timur kandang (sejak awal adegan). */
const TOBY0 = { x: -122.4, z: 2.6, heading: 200 };
/** Garis berdiri di dalam kusen pintu kandang (dinding timur x −126.1). */
const DOOR_IN_X = -126.45;
const GALLOP = 16.5;
const RIDER_V = 16.0;
const JACK_V = 15.6;
const R2_V = 15.0;
/** Lintasan berkelok di antara stasiun & rel: canter cepat. */
const TOWN_V = 8.5;
/** Masuk halaman peternakan & lorong kandang: diturunkan bertahap agar sliding stop muat di lorong. */
const BARN_V = 9.0;
/** [x, z, kecepatan, lead opsional (detik; negatif = tunggu lebih lama sebelum waypoint berikutnya)] */
type Leg = [number, number, number, number?];
/** Jalur berpacu: ngarai lurus ke selatan → tikungan → jembatan → perlintasan → Jalan Tepi Danau. */
const CANYON_ROUTE: Leg[] = [
  // mulut ngarai: lurus melewati batu (215.4, 6) & bongkah barat (x 197…212, z −6…14), lalu belok lebar ke jalan danau
  [219.6, 2.0, GALLOP, 0.3],
  [218.8, 14.5, GALLOP, 0.3],
  [211.0, 21.2, GALLOP, 0.3],
  [204.0, 22.5, GALLOP, 0.3],
  [190.0, 22.5, GALLOP, 0.2], // pelurus: masuk tanjakan timur tepat di tengah jalur
  [134.0, 22.5, GALLOP, 0.2], // ujung barat dek (tengah, z 22.5)
  [118.0, 22.5, GALLOP],
];
/**
 * Nora: ngarai → jembatan → perlintasan → Jalan Tepi Danau → belok ke jalan silang (x≈0) → Main Street ke barat →
 * jembatan sungai kecil → peternakan → melesat masuk KANDANG (pintu timur, (−126, −2)) → rem penuh di lorong.
 */
const NORA_ROUTE: Leg[] = [
  [219.4, -42.0, GALLOP, 0.3], // pelurus di tengah ngarai: menjauhi batu (223.4, −47) di sisi timur
  ...CANYON_ROUTE.slice(0, 6),
  // keluar jembatan langsung belok kanan ke kota: seberangi rel di selatan ujung kereta parkir (z 15.5),
  // lewat selatan gedung stasiun (x 72…80, z −7…7), masuk Main Street
  [104.0, 21.8, GALLOP, 0.4],
  [87.0, 20.4, TOWN_V, 0.4], // belok kiri ke kota: menjauhi tiang (81.0, 18.8) & (82.9, 12.0)
  [75.0, 12.0, TOWN_V, 0.4],
  [64.0, 3.5, TOWN_V, 0.4],
  [50.0, 0.4, GALLOP],
  [-14.0, 0.4, GALLOP],
  [-50.0, 0.0, GALLOP, 0.6],
  [-71.0, 0.0, GALLOP, 0.3],
  [-90.0, 0.0, 11.0, 0.3],
  [-112.0, -1.9, BARN_V],
  // lurus menembus pintu timur (x −126.1) ke ujung lorong — TANPA rem otomatis; sliding stop dipicu di ambang pintu
  [-139.0, -2.05, BARN_V],
];
/**
 * Pengejar keluar jembatan → simpang (ragu sejenak: Nora hilang dari pandangan di balik stasiun) → yakin lurus,
 * memacu penuh di Jalan Tepi Danau → ujung barat di depan peternakan: kehilangan jejak, melambat & menyisir.
 */
/** Simpang ujung jembatan: ragu sebentar (Nora lenyap di balik stasiun), menoleh ke kota, lalu yakin lurus. */
const FORK = (dz: number): Leg[] => [
  [104.0, 22.4 + dz, 5.0],
  [90.0, 22.4 + dz, 2.8],
];
const LAKE_CHASE = (v: number): Leg[] => [
  [86.0, 22.5, v, 0.3],
  [40.0, 22.6, v],
  // gerobak parkir (x −9.7…−5.5, z 21.7…23.5) & tangga luar (z ≤ 17.2): lewati lajur selatan z 19.6
  [6.0, 19.6, v],
  [-16.0, 19.6, v],
  [-46.0, 22.3, v],
];
/**
 * Pengejar dari tepi danau barat → ujung barat Main Street → LANGSUNG ke utara lewat jalur hutan (tidak menyeberang
 * jembatan peternakan) → jembatan sungai utara (z −45) → Jalan Utara Peternakan → kota pegunungan Pinecrest. Mereka kehilangan jejak Nora.
 */
const TO_COAL = (v: number, dz = 0): Leg[] => [
  [-55.0, 20.6 + dz * 0.5, 3.4, 0.3], // ujung barat tepi danau, di seberang peternakan: kehilangan jejak
  [-62.0, 12.0 + dz * 0.5, 2.6, 0.4], // menyisir di depan peternakan (pintu kandang sudah tertutup)
  [-66.0, 4.0 + dz * 0.5, 3.0, 0.4],
  [-68.4, -4.0, v, 0.4],
  [-68.4, -38.0, Math.min(v, 9.0), 0.5], // melambat sebelum belok tajam ke jembatan sungai utara (sempit)
];
/** Dari jalur hutan (−68.4, −38): belok barat menyeberang jembatan sungai utara → Pinecrest. */
const TO_COAL_WEST = (v: number, dz = 0): Leg[] => [
  [-72.0, -45.0 + dz * 0.3, 7.0, 0.3],
  [-90.0, -45.0 + dz * 0.3, v, 0.3],
  [-148.0, -45.0 + dz * 0.3, v, 0.5],
  [-166.0, -41.0, v, 0.5],
  [-186.0, -34.0, v, 0.5],
  [-205.0, -32.0, 5.0],
];
/** Pengejar: rute sama sampai kota, lalu lurus di Main Street (kehilangan jejak). */
/** Anggota geng yang mengobrol di belakang kuda tertambat (saling berhadapan). */
const GANG = [
  { id: 'jack', x: 215.0, z: -87.6, heading: 70 },
  { id: 'rider', x: 217.5, z: -87.2, heading: -110 },
  { id: 'rider2', x: 216.3, z: -85.6, heading: 175 },
] as const;

/**
 * Obrolan hidup: pembicara bergantian (gestur bicara, menunjuk, mengangkat bahu, tolak pinggang), pendengar menoleh ke
 * pembicara (mendengar, bersedekap, tertawa), sesekali menggeser tumpuan badan. Deterministik (seed).
 */
function chatter(b: SceneBuilder, members: ReadonlyArray<{ id: string; x: number; z: number; heading: number }>, t0: number, t1: number, seed: number) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const headTo = (m: (typeof members)[number], o: (typeof members)[number]) => {
    const bearing = (Math.atan2(o.x - m.x, o.z - m.z) * 180) / Math.PI;
    let rel = bearing - m.heading;
    rel = ((rel + 540) % 360) - 180;
    return Math.max(-70, Math.min(70, rel));
  };
  // pembicara: gestur bicara (mulut bergerak), sesekali menunjuk ke lawan bicara
  const SPEAK: Array<['talk' | 'point', 'smile' | 'smirk' | 'neutral' | 'serious']> = [
    ['talk', 'smile'],
    ['talk', 'smirk'],
    ['talk', 'neutral'],
    ['talk', 'serious'],
    ['point', 'smirk'],
  ];
  // pendengar: menoleh ke pembicara, mendengar / bersedekap / tolak pinggang — tenang, tidak kaget
  const LISTEN: Array<['listen' | 'fold' | 'idle' | 'hips', 'smile' | 'neutral' | 'smirk']> = [
    ['listen', 'smile'],
    ['fold', 'neutral'],
    ['idle', 'smirk'],
    ['hips', 'smile'],
    ['listen', 'neutral'],
  ];
  let t = t0;
  let speaker = 0;
  while (t < t1) {
    const sp = members[speaker];
    const [pose, expr] = SPEAK[Math.floor(rnd() * SPEAK.length)];
    const other = members[(speaker + 1 + Math.floor(rnd() * (members.length - 1))) % members.length];
    b.act(sp.id, t, pose, expr, headTo(sp, other));
    if (pose === 'point') b.act(sp.id, t + 0.8, 'talk', expr, headTo(sp, other));
    members.forEach((m, i) => {
      if (i === speaker) return;
      const [lp, le] = LISTEN[Math.floor(rnd() * LISTEN.length)];
      b.act(m.id, t + 0.15 + rnd() * 0.35, lp, le, headTo(m, sp));
    });
    t += 1.5 + rnd() * 1.2;
    speaker = (speaker + 1 + Math.floor(rnd() * (members.length - 1))) % members.length;
  }
}

/** Detik penjaga menara berteriak = jangkar semua kejadian sesudahnya (geser ini → seluruh rangkaian ikut bergeser). */
/** Pembuka: Nora menunggu di sisi pos komando sambil mengamati (detik) — semua kejadian sesudahnya bergeser sebanyak ini. */
const OPEN = 13.0;
const T_ALARM = 16.2 + OPEN;
/** Offset kejadian dari T_ALARM — diukur dari simulasi kejar-kejaran (bukan diatur demi kamera). */
const D_CRASH1 = 10.65;
/** Jack di dek jembatan (terukur): tembakan terakhir ke arah Nora yang menghilang ke kota. */
const D_BRIDGE = 18.7;
/** Detik (relatif T_ALARM) kuda Nora berhenti penuh di lorong kandang — TERUKUR dari sampling (rute pacu 16.5 m/s). */
const D_STOP = 40.18;
const PURSUIT_ROUTE = (v: number): Leg[] => CANYON_ROUTE.map(([x, z, , l]) => [x, z, v, l] as Leg);

/** Waktu tempuh satu leg dengan profil fisika kuda: akselerasi ≈7 m/s², rem lintasan ≈4.2 m/s² (lihat horseLocomotion). */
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
 * Kirim SELURUH lintasan dalam satu key (kuda mengambil titik berikutnya begitu melewati titik sekarang — tak bergantung
 * jadwal). Kecepatan lewat tiap titik dibatasi cengkeraman lateral pada sudut belok. Mengembalikan perkiraan detik tiba
 * di titik terakhir (profil fisika) untuk menjadwalkan kejadian lain.
 */
function route(b: SceneBuilder, h: string, t0: number, from: [number, number], legs: Leg[], v0 = 0, carryLast = 0) {
  let t = t0;
  let [px, pz] = from;
  let vIn = v0;
  const pts: Array<[number, number, number, number]> = [];
  legs.forEach(([x, z, v], i) => {
    let exit = i === legs.length - 1 ? carryLast : 0;
    const nx = legs[i + 1];
    if (nx) {
      const a0 = Math.atan2(x - px, z - pz);
      const a1 = Math.atan2(nx[0] - x, nx[1] - z);
      let th = Math.abs(a1 - a0) % (2 * Math.PI);
      if (th > Math.PI) th = 2 * Math.PI - th;
      const vCorner = th < 0.05 ? 99 : Math.sqrt(9 * Math.max(2.5, 6 / Math.tan(th / 2)));
      exit = Math.max(2.0, Math.min(v, nx[2], vCorner));
    }
    pts.push([x, z, v, exit]);
    t += legTime(Math.hypot(x - px, z - pz), vIn, v, exit);
    vIn = exit;
    px = x;
    pz = z;
  });
  const [p0, ...rest] = pts;
  b.ride(h, t0, p0[0], p0[1], p0[2], p0[2] > 5, p0[3], rest);
  return t;
}

let TS_SCR = 0;

export function buildS01(): RigmoProject {
  const b = new SceneBuilder('ww01_s01', 'S01 · Cold Open — Kabur dari Redrock', manifest as unknown as VoiceManifest);
  // slow-motion sungguhan di sekitar tembakan Nora (peluru terbang → kuda pengejar tertembak)
  const T_FIRE = T_ALARM + D_CRASH1 - 0.12;
  const T_HIT = T_ALARM + D_CRASH1;
  b.slowmo(T_FIRE - 0.06, T_HIT + 0.22, 0.08);
  b.bullet(T_FIRE, T_HIT, 'noraH', 'riderH');

  /* ───────── pemeran & kuda ───────── */
  // Geng berdiri mengobrol di depan teras pos komando; kuda ditambat di sebelah timur. Nora mengendap di belakang mereka.
  cast(b, 'nora', { x: 206.0, z: -101.6, heading: 20, pose: 'sneak', expression: 'tense' }); // jongkok di sisi barat pos komando
  cast(b, 'guard', { x: 214.1, z: -74.2, y: 5.8, heading: 0, pose: 'fold', expression: 'neutral' });
  // geng mengobrol di belakang kuda yang ditambat (saling berhadapan, membelakangi pagar selatan)
  for (const m of GANG) cast(b, m.id, { x: m.x, z: m.z, heading: m.heading, pose: 'idle', expression: 'smile' });
  // Toby: bocah kandang, menyapu jerami di depan pintu timur kandang peternakan
  cast(b, 'toby', { ...TOBY0, pose: 'inspect', expression: 'neutral' });
  horse(b, 'noraH', { x: 219.8, z: -65.6, heading: 0 });
  for (const [id, st] of BARN_STALL_HORSES) horse(b, id, st);
  // kuda ditambat menghadap tiang tambat di depan pagar halaman
  horse(b, 'jackH', { x: 214.6, z: -91.4, heading: 180 });
  horse(b, 'riderH', { x: 216.6, z: -91.4, heading: 180 });
  horse(b, 'rider2H', { x: 218.6, z: -91.4, heading: 180 });

  /* ───────── Nora jongkok mengendap; penjaga menara mengantuk; geng asyik mengobrol ───────── */
  // menunggu & mengamati: menara (sedikit kanan) → geng di depan pagar (kiri) → kembali waspada
  b.act('nora', 0, 'sneak', 'tense', 0);
  b.act('nora', 3.2, 'sneak', 'tense', -4);
  b.act('nora', 5.6, 'sneak', 'tense', 16);
  b.act('nora', 8.0, 'sneak', 'tense', 4);
  b.move('nora', 8.4, 206.0, -101.6, 20); // jangkar: mulai bergerak setelah ini
  b.move('nora', 14.2, 204.0, -89.5, 0); // menyusuri lorong antara pos komando & palisade barat
  b.move('nora', 18.8, 204.0, -79.2, 0);
  b.move('nora', 20.0, 204.0, -79.2, 90);
  b.act('nora', 19.0, 'sneak', 'tense', 15);
  b.act('nora', 20.6, 'sneak', 'tense', 0);
  b.move('nora', 25.4, 212.6, -77.4, 90);
  b.move('nora', 26.6, 212.6, -77.4, 90);
  b.act('nora', 25.6, 'sneak', 'fear', 30);
  b.act('nora', 26.5, 'sneak', 'tense', 0);
  b.move('nora', 28.0, 219.4, -75.6, 90);
  b.move('nora', T_ALARM, 219.3, -71.4, 0); // keluar gerbang → terlihat penjaga menara
  chatter(b, GANG, 0, T_ALARM - 0.2, 4127);
  b.act('guard', 0, 'fold', 'neutral', -20);
  b.act('guard', T_ALARM - 0.4, 'idle', 'surprise', 35);
  b.act('guard', T_ALARM - 0.05, 'point', 'angry', 30);
  b.say('guard', T_ALARM, 's01_01');

  /* ───────── alarm: Nora lari & naik kuda; geng lari ke kuda masing-masing & naik sambil berlari ───────── */
  const T = (dt: number) => T_ALARM + dt;
  b.act('nora', T(0.05), 'hold', 'fear', 0);
  b.act('nora', T(0.9), 'hold', 'serious', 0);
  b.move('nora', T(1.4), 219.6, -67.4, 0);
  b.mount('nora', 'noraH', T(1.0), 'running');
  // penjaga: berteriak sambil menunjuk (lepas otomatis) → meraih pistol → membidik → dua tembakan → menurunkan pistol
  b.act('guard', T(2.0), 'draw', 'angry', 28);
  b.act('guard', T(2.7), 'aimFwd', 'angry', 28);
  b.sfx(T(3.6), 'gunshot', 1.0, 'guard');
  // tembakan penjaga mengagetkan kuda Nora: berdiri dua kaki (1.5 s) sebelum Nora berhasil memacunya — geng memperkecil jarak
  b.horseDo('noraH', T(3.62), 'rear');
  b.sfx(T(4.6), 'gunshot', 0.95, 'guard');
  b.act('guard', T(5.3), 'idle', 'angry', 18); // pistol diturunkan, menatap debu ke arah ngarai
  b.act('nora', T(3.62), 'hold', 'fear', 0); // menahan kekang saat kuda berdiri kaget
  b.act('nora', T(5.1), 'hold', 'serious', 0);
  for (const [m, h, hx, hz, react] of [
    [GANG[0], 'jackH', 213.8, -91.4, 0.35],
    [GANG[1], 'riderH', 215.8, -91.4, 0.25],
    [GANG[2], 'rider2H', 217.8, -91.4, 0.5],
  ] as const) {
    const id = m.id;
    b.act(id, T(react - 0.1), 'shockBack', 'surprise', 0);
    b.move(id, T(react), m.x, m.z, m.heading);
    const run = 1.2;
    b.move(id, T(react + run), hx, hz, 180); // lari ke sisi sanggurdi kudanya
    b.act(id, T(react + 0.6), 'idle', 'angry', 0);
    b.mount(id, h, T(react + run + 0.6), 'standing'); // berhenti di samping sanggurdi lalu naik → kuda tetap menghadap gerbang
  }
  b.say('rider', T(1.5), 's01_02');

  /* ───────── satu kejadian berkelanjutan: semua berpacu begitu duduk di pelana ───────── */
  for (const dt of [3.8, 4.4]) b.ride('noraH', T(dt), NORA_ROUTE[0][0], NORA_ROUTE[0][1], GALLOP, true);
  route(b, 'noraH', T(5.0), [221.6, -59.7], NORA_ROUTE, 8, BARN_V);
  // mundur dari tiang tambat lalu memutar ke gerbang
  const GATE_IN: Leg = [219.5, -80.0, 4.6];
  const GATE_OUT: Leg = [219.5, -66.0, 10.0];
  route(b, 'riderH', T(3.1), [216.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE(RIDER_V)]);
  route(b, 'jackH', T(3.9), [214.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE(JACK_V)]);
  route(b, 'rider2H', T(4.6), [218.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE(R2_V)]);
  b.say('jack', T(4.2), 's01_03');

  /* ───────── tembak-menembak sambil berpacu; kuda penunggang 1 tumbang → yang di belakang mengerem & memutar ───────── */
  // pengejar baru menembak setelah benar-benar memacu keluar gerbang (rider ≥ 12 m/s sejak T+8.8)
  b.act('rider', T(8.0), 'aimFwd', 'angry', 0);
  b.sfx(T(8.6), 'gunshot', 0.8, 'rider');
  b.sfx(T(9.2), 'gunshot', 0.75, 'rider');
  b.act('jack', T(9.3), 'aimFwd', 'angry', 0);
  b.sfx(T(9.8), 'gunshot', 0.85, 'jack');
  b.say('rider', T(6.3), 's01_05');
  b.act('nora', T(11.2), 'hold', 'angry', 0);
  b.say('nora', T(11.4), 's01_06');
  // Nora menoleh di pelana, mencabut pistol, menembak kuda pengejar terdepan → kuda itu tumbang
  b.act('nora', T(D_CRASH1 - 1.4), 'aim', 'angry', 0);
  b.sfx(T(D_CRASH1 - 0.8), 'gunshot', 0.95);
  b.sfx(T_FIRE, 'gunshot', 1.0);
  b.horseDo('riderH', T(D_CRASH1), 'ragdoll', 1, 0.1);
  b.act('jack', T(D_CRASH1 + 0.25), 'hold', 'surprise', 0); // turunkan pistol: dua tangan ke tali kekang untuk mengerem
  b.act('nora', T(D_CRASH1 + 0.4), 'hold', 'serious', 0);
  // setelah ngarai → jembatan: berdampingan di tengah jalur (Jack z 21.6, rider2 z 23.4) → ujung jembatan
  const afterCanyon = (v: number, dz: number): Leg[] => [
    [219.6, 2.0, v, 0.3],
    [218.8 + dz * 0.5, 14.5, v, 0.3],
    [211.0, 21.2 + dz, v, 0.3],
    [204.0, 22.5 + dz, v, 0.3],
    [190.0, 22.5 + dz, v, 0.2],
    [134.0, 22.5 + dz, v, 0.2],
    [100.0, 22.5 + dz, v],
  ];

  // kuda penunggang 1 tumbang di z ≈ −34 dan terseret ke (221.4, −17.8), penunggang terlempar ke (219.6, −18.7), batu timur
  // (223, −17): Jack & rider2 mengerem keras di lajur tengah, lewat batu (215.1, −35), lalu menyelinap di lajur barat
  // (x ≈ 217.8) antara batu-batu barat dan bangkai kuda + penunggang
  // satu rantai kontinu per pengejar: hindari kuda tumbang → ngarai → jembatan → simpang (ragu) → tepi danau →
  // kehilangan jejak di depan peternakan → jalur hutan utara → Pinecrest. Waktu tiap waypoint dari profil fisika.
  const lakeOn = (v: number, dz: number): Leg[] => [...afterCanyon(v, dz).slice(0, -1), ...FORK(dz), ...LAKE_CHASE(v)];
  route(b, 'jackH', T(D_CRASH1 + 0.15), [219.5, -45.0],
    [[219.5, -42.0, 7.0], [217.9, -30.0, 7.5], [217.7, -18.0, 8.0], [218.7, -8.0, 11.0], ...lakeOn(JACK_V, -0.9), ...TO_COAL(JACK_V, 0), ...TO_COAL_WEST(JACK_V, 0)],
    JACK_V);
  route(b, 'rider2H', T(D_CRASH1 + 0.35), [219.6, -48.5],
    [[219.5, -44.0, 9.0], [218.0, -30.0, 8.0], [217.8, -18.0, 8.5], [218.9, -8.0, 11.0], ...lakeOn(R2_V, 0.9), ...TO_COAL(R2_V, 1.6), ...TO_COAL_WEST(R2_V, 1.6)],
    R2_V);
  b.say('jack', T(D_CRASH1 + 1.6), 's01_07');

  /* ───────── Jembatan: Jack menembak sambil berpacu dari tanjakan, Nora memacu kudanya ───────── */
  b.sfx(T(D_BRIDGE), 'gunshot', 0.9, 'jack');
  b.sfx(T(D_BRIDGE + 0.5), 'gunshot', 0.85, 'jack');
  b.say('nora', T(D_BRIDGE + 0.8), 's01_04');

  /* ───────── KANDANG peternakan: Toby di depan pintu, Nora melesat masuk, sliding stop di lorong, keduanya menarik pintu ───────── */
  const TS = T(D_STOP); // detik kuda Nora berhenti penuh di lorong kandang (terukur: sliding stop dari ambang pintu)
  TS_SCR = TS;
  b.horseDo('noraH', TS - 1.0, 'slidingStop');
  b.dismount('nora', 'noraH', TS + 0.2, 'front_slide');
  b.sfx(TS - 0.9, 'snort', 0.7, 'noraH');
  b.sfx(TS - 0.4, 'horseWhinny', 0.75, 'dustyH'); // kuda kandang kaget
  // Toby: bocah kandang menyapu jerami di depan pintu sejak awal; tembakan jauh dari jembatan membuatnya waspada
  b.act('toby', 0, 'inspect', 'neutral', 0);
  b.act('toby', T(D_BRIDGE) + 0.4, 'shockBack', 'surprise', 0);
  b.move('toby', T(D_BRIDGE) + 1.0, TOBY0.x, TOBY0.z, TOBY0.heading); // jangkar
  b.move('toby', T(D_BRIDGE) + 1.8, TOBY0.x, TOBY0.z, 90); // menoleh ke arah kota
  b.act('toby', T(D_BRIDGE) + 1.6, 'idle', 'fear', 0);
  // Nora muncul di ujung jalan: Toby menunjuk, lalu menepi dari jalur kuda sambil melambai menyuruh masuk
  b.act('toby', TS - 6.4, 'point', 'surprise', 0);
  b.move('toby', TS - 4.2, TOBY0.x, TOBY0.z, 90); // jangkar
  b.move('toby', TS - 2.8, -122.2, 4.4, 90);
  b.act('toby', TS - 3.0, 'wave', 'fear', 0);
  // kuda lewat → Toby menyusul masuk ke kusen utara, berbalik menghadap daun pintu kiri
  b.move('toby', TS - 0.4, -122.2, 4.4, 200); // jangkar
  b.move('toby', TS + 1.3, DOOR_IN_X, -0.45, 90);
  const tTobyEnd = b.say('toby', TS + 0.2, 's01_08');
  const tNoraEnd = b.say('nora', tTobyEnd + 0.12, 's01_09'); // memotong tepat di akhir kalimat Toby, tanpa tumpang-tindih
  // Toby: cengkeram tepi daun kiri dengan dua tangan, kuda-kuda menarik, melangkah menyamping bersama pintu
  const tL0 = Math.max(TS + 1.6, tTobyEnd + 0.5);
  const tL1 = tL0 + 1.5;
  b.act('toby', tL0 - 0.35, 'doorPull', 'fear', 0);
  b.move('toby', tL0, DOOR_IN_X, -0.45, 90); // jangkar
  b.slideDoor('ranchBarnDoorL', tL0, tL1, -1.65);
  b.move('toby', tL1, DOOR_IN_X, -1.45, 90, undefined, true);
  b.sfx(tL0, 'barnDoor', 0.8, 'toby');
  b.sfx(tL1, 'impact', 0.3, 'toby');
  b.act('toby', tL1 + 0.35, 'hold', 'fear', 0);
  // Nora: lepas dari kuda, bergegas ke kusen selatan, tarik daun kanan
  b.move('nora', TS + 1.5, -131.3, -1.1, 90); // jangkar setelah turun
  const tR0 = Math.max(TS + 3.3, tNoraEnd + 0.2);
  const tR1 = tR0 + 1.4;
  b.move('nora', tR0 - 0.1, DOOR_IN_X, -3.55, 90);
  b.act('nora', TS + 1.5, 'hold', 'tense', 0);
  b.act('nora', tR0 - 0.4, 'doorPull', 'serious', 0);
  b.slideDoor('ranchBarnDoorR', tR0, tR1, 1.65);
  b.move('nora', tR1, DOOR_IN_X, -2.55, 90, undefined, true);
  b.sfx(tR0, 'barnDoor', 0.85, 'nora');
  b.sfx(tR1, 'impact', 0.35, 'nora');
  b.act('nora', tR1 + 0.3, 'hold', 'tense', 0);
  // mundur selangkah dari pintu; Toby merapat ke celah di antara dua daun, mengintip jalan
  b.move('nora', tR1 + 0.5, DOOR_IN_X, -2.55, 90); // jangkar
  b.move('nora', tR1 + 1.6, -127.8, -3.3, 90); // = S01_END.nora
  b.move('toby', tR1 + 0.7, DOOR_IN_X, -1.45, 90); // jangkar
  b.move('toby', tR1 + 1.8, -126.4, -2.0, 90); // = S01_END.toby (celah pintu)

  /* ───────── kamera ───────── */
  // O · PEMBUKA: third-person close-up dari balik bahu Nora yang jongkok di sisi pos komando; kamera zoom telefoto
  //     halus ke titik-titik pantauan (penjaga menara → geng di depan pagar halaman) lalu kembali ke Nora
  b.shot(0, {
    label: 'Pembuka — Nora mengamati (third-person, tele)',
    focal: 32,
    aperture: 5.6,
    focalKeys: [
      [0, 32],
      [2.6, 34],
      [4.6, 150],
      [5.6, 150],
      [7.2, 115],
      [8.6, 115],
      [10.0, 34],
    ],
    keys: [
      { at: 0, mode: 'point', eye: [204.6, 1.45, -102.1], target: [206.4, 1.05, -100.6] },
      { at: 2.6, mode: 'point', eye: [204.6, 1.45, -102.0], target: [207.2, 1.6, -97.0] },
      { at: 4.6, mode: 'point', eye: [204.6, 1.45, -102.0], target: [214.1, 6.9, -74.2] },
      { at: 5.6, mode: 'point', eye: [204.6, 1.45, -102.0], target: [214.1, 6.9, -74.2] },
      { at: 7.2, mode: 'point', eye: [204.6, 1.45, -102.0], target: [216.3, 1.5, -86.8] },
      { at: 8.6, mode: 'point', eye: [204.6, 1.45, -102.0], target: [216.3, 1.5, -86.8] },
      { at: 10.0, mode: 'look', actor: 'nora', eye: [204.5, 1.45, -102.6], bone: 'chest', smooth: 0.25 },
    ],
  });
  // A · establishing dari pojok kanan-bawah di atas pagar, turun pelan sambil tilt naik — Nora menyusuri palisade barat
  b.shot(10.0, {
    label: 'Pojok pagar — establishing',
    focal: 24,
    aperture: 16,
    keys: [
      { at: 10.0, mode: 'point', eye: [235.4, 9.5, -75.2], target: [213.5, -2.6, -83.0] },
      { at: 19.4, mode: 'point', eye: [235.4, 5.0, -75.2], target: [211.0, 1.4, -84.5] },
    ],
  });
  // N1 · Nora mengendap — rendah di depan jalurnya, mengikuti kepala
  b.shot(19.4, {
    label: 'Nora mengendap — rendah',
    focal: 50,
    aperture: 4,
    keys: [{ at: 19.4, mode: 'look', actor: 'nora', eye: [210.5, 0.9, -82.2], bone: 'head', smooth: 0.3 }],
  });
  // B · teras pos komando, telefoto ekstrem melewati kuda tertambat: fokus geng mengobrol → Nora tiba-tiba lewat → rack focus
  b.shot(21.4, {
    label: 'Teras — telefoto rack focus ke Nora',
    focal: 85,
    aperture: 2.8,
    focusKeys: [
      [21.4, 11.6],
      [23.0, 11.6],
      [24.8, 21.0],
      [27.0, 20.5],
    ],
    keys: [{ at: 21.4, mode: 'point', eye: [214.6, 2.05, -98.6], target: [216.2, 1.2, -80.0] }],
  });
  // N2 · Nora menyelinap ke gerbang di bawah menara
  b.shot(25.4, {
    label: 'Nora menyelinap ke gerbang',
    focal: 40,
    aperture: 5.6,
    keys: [{ at: 25.4, mode: 'look', actor: 'nora', eye: [217.0, 1.0, -81.0], bone: 'head', smooth: 0.3 }],
  });
  // C · penjaga di menara — sejajar platform
  b.shot(27.0, {
    label: 'Penjaga di menara',
    focal: 40,
    aperture: 8,
    keys: [{ at: 27.0, mode: 'look', actor: 'guard', eye: [208.6, 7.0, -81.4], bone: 'head', smooth: 0.2 }],
  });
  // E · penjaga menggertak — dari luar gerbang, sejajar platform
  b.shot(T_ALARM - 0.2, {
    label: 'Penjaga menggertak',
    focal: 40,
    aperture: 5.6,
    keys: [{ at: T_ALARM - 0.2, mode: 'look', actor: 'guard', eye: [217.6, 6.8, -69.4], bone: 'head', smooth: 0.15 }],
  });
  // F · Nora lari & naik kuda di luar gerbang — wide tajam
  b.shot(T_ALARM + 2.9, {
    label: 'Nora memacu kuda',
    focal: 24,
    aperture: 16,
    shake: 0.08,
    shakeFreq: 2.5,
    keys: [{ at: T_ALARM + 2.9, mode: 'look', actor: 'nora', eye: [205.0, 1.4, -61.5], smooth: 0.25 }],
  });
  // G · geng berlari ke tiang tambat & naik kuda — telefoto ekstrem dari jauh, pan pelan mengikuti
  b.shot(T_ALARM + 0.9, {
    label: 'Geng lari & naik kuda — telefoto',
    focal: 135,
    aperture: 5.6,
    shake: 0.05,
    shakeFreq: 1.6,
    keys: [
      { at: T_ALARM + 0.9, mode: 'point', eye: [226.4, 1.8, -78.5], target: [216.2, 1.2, -88.6] },
      { at: T_ALARM + 2.9, mode: 'point', eye: [226.4, 1.8, -78.5], target: [216.8, 1.6, -91.0] },
    ],
  });
  // H · HOOK — ultrawide dekat di depan kuda Nora, ikut posisi
  b.shot(T_ALARM + 6.2, {
    label: 'HOOK — ultrawide depan kuda',
    focal: 16,
    aperture: 11,
    shake: 0.25,
    shakeFreq: 8.5,
    jolts: [[T_ALARM + 6.9, 0.35, 12]],
    keys: [{ at: T_ALARM + 6.2, mode: 'follow', actor: 'nora', offset: [0.3, 0.45, 3.6], smooth: 0.3 }],
  });
  // G2 · geng menerobos gerbang — wide tajam dari luar
  b.shot(T_ALARM + 8.6, {
    label: 'Geng menerobos gerbang',
    focal: 24,
    aperture: 16,
    shake: 0.1,
    shakeFreq: 2.5,
    keys: [{ at: T_ALARM + 8.6, mode: 'look', actor: 'rider', eye: [226.0, 1.1, -62.5], smooth: 0.25 }],
  });
  // J · SATU KAMERA: Nora berpacu → menoleh & membidik → peluru slow-mo diikuti dari belakang → mundur sambil zoom telefoto ke kuda yang tumbang
  b.shot(T_ALARM + 10.4, {
    label: 'Tembakan — peluru slow-mo',
    focal: 30,
    aperture: 5.6,
    shake: 0.2,
    shakeFreq: 8.5,
    focalKeys: [
      [T_ALARM + 10.4, 30],
      [T_FIRE, 30],
      [T_HIT, 32],
      [T_HIT + 0.9, 135],
    ],
    jolts: [[T_FIRE, 0.35, 14]],
    keys: [
      { at: T_ALARM + 10.4, mode: 'follow', actor: 'nora', offset: [3.6, 0.8, 0.6], bone: 'head', smooth: 0.35 },
      { at: T_FIRE - 0.9, mode: 'follow', actor: 'nora', offset: [-2.4, 0.6, -1.3], bone: 'head', smooth: 0.3 },
      { at: T_FIRE, mode: 'follow', actor: 'bullet', offset: [-0.25, 1.32, 0.75], smooth: 0 },
      { at: T_HIT - 0.005, mode: 'follow', actor: 'bullet', offset: [-0.25, 1.32, 0.75], smooth: 0 },
      { at: T_HIT + 0.9, mode: 'look', actor: 'riderH', eye: [226.0, 2.0, -22.0], smooth: 0.1 },
      { at: T_HIT + 3.2, mode: 'look', actor: 'riderH', eye: [226.0, 2.0, -22.0], smooth: 0.1 },
    ],
  });
  // L · third-person — menuju jembatan
  b.shot(T_ALARM + 17.2, {
    label: 'Third-person — menuju jembatan',
    focal: 24,
    aperture: 11,
    shake: 0.18,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 17.2, mode: 'follow', actor: 'nora', offset: [4.8, 1.4, 1.0], smooth: 0.35 }],
  });
  // M · F1 — kamera di tengah jembatan, mengunci Nora, zoom otomatis menurut jarak
  b.shot(T_ALARM + 20.2, {
    label: 'Jembatan — kamera F1',
    focal: 60,
    aperture: 16,
    autoZoom: { frameHeight: 4.2, min: 16, max: 220 },
    jolts: [[T_ALARM + 20.4, 0.15, 12], [T_ALARM + 20.9, 0.15, 12]],
    keys: [{ at: T_ALARM + 20.2, mode: 'look', actor: 'nora', eye: [156.0, 4.6, 24.9], smooth: 0.15 }],
  });
  // Q0 · Nora keluar jembatan & langsung belok kanan ke kota — dari perlintasan rel (cut tepat saat ia meninggalkan dek)
  b.shot(T_ALARM + 26.5, {
    label: 'Keluar jembatan — belok kanan ke kota',
    focal: 28,
    aperture: 11,
    shake: 0.06,
    shakeFreq: 4,
    keys: [{ at: T_ALARM + 26.5, mode: 'look', actor: 'nora', eye: [80.0, 2.0, 16.5], bone: 'chest', smooth: 0.2 }],
  });
  // N · pengejar di jembatan — tracking samping rendah, berdampingan di tengah dek
  b.shot(T_ALARM + 30.4, {
    label: 'Pengejar di jembatan — tracking samping',
    focal: 32,
    aperture: 8,
    shake: 0.18,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 30.4, mode: 'follow', actor: 'jack', offset: [1.2, 0.9, -5.2], bone: 'chest', smooth: 0.3 }],
  });
  // O2 · insert: Toby di depan kandang peternakan mendengar tembakan, menatap ke timur
  b.shot(T_ALARM + 33.4, {
    label: 'Toby di depan kandang — dengar tembakan',
    focal: 40,
    aperture: 4,
    keys: [{ at: T_ALARM + 33.4, mode: 'look', actor: 'toby', eye: [-118.6, 1.5, 3.6], bone: 'head', smooth: 0.2 }],
  });
  // P · ultrawide depan — menuju kota
  b.shot(T_ALARM + 34.9, {
    label: 'Ultrawide depan — menuju kota',
    focal: 18,
    aperture: 11,
    shake: 0.25,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 34.9, mode: 'follow', actor: 'nora', offset: [-5.0, 0.5, 0.6], smooth: 0.3 }],
  });
  // P1 · simpang ujung jembatan: pengejar ragu — Nora lenyap di balik stasiun (telefoto dari sisi stasiun)
  b.shot(T_ALARM + 38.9, {
    label: 'Simpang — pengejar kehilangan pandangan',
    focal: 70,
    aperture: 8,
    keys: [{ at: T_ALARM + 38.9, mode: 'look', actor: 'jack', eye: [76.0, 2.4, 27.0], bone: 'chest', smooth: 0.3 }],
  });
  // Q3 · Main Street ke barat — tracking samping Nora
  b.shot(T_ALARM + 44.4, {
    label: 'Main Street — tracking',
    focal: 28,
    aperture: 8,
    shake: 0.2,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 44.4, mode: 'follow', actor: 'nora', offset: [0.6, 1.0, -4.6], bone: 'chest', smooth: 0.3 }],
  });
  // LK · pengejar memacu yakin di Jalan Tepi Danau (masih membawa momentum kejar)
  b.shot(T_ALARM + 48.9, {
    label: 'Pengejar memacu di tepi danau',
    focal: 28,
    aperture: 8,
    shake: 0.2,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 48.9, mode: 'follow', actor: 'jack', offset: [-1.5, 0.9, -4.8], bone: 'chest', smooth: 0.3 }],
  });
  // N1 · jembatan sungai kecil — Nora menyeberang
  b.shot(T_ALARM + 52.4, {
    label: 'Jembatan sungai',
    focal: 24,
    aperture: 11,
    keys: [{ at: T_ALARM + 52.4, mode: 'look', actor: 'nora', eye: [-69.5, 2.1, -7.6], smooth: 0.2 }],
  });
  // T1 · dari balik bahu Toby: Nora datang menembus gerbang peternakan
  b.shot(T_ALARM + 56.2, {
    label: 'Toby melihat Nora datang',
    focal: 35,
    aperture: 5.6,
    keys: [{ at: T_ALARM + 56.2, mode: 'look', actor: 'nora', eye: [-124.4, 1.75, 3.9], bone: 'chest', smooth: 0.2 }],
  });
  // N2 · dari dalam kandang: Nora melesat masuk, rem penuh di lorong
  b.shot(T_ALARM + 59.4, {
    label: 'Melesat masuk kandang — dari dalam',
    focal: 24,
    aperture: 5.6,
    jolts: [[TS_SCR - 0.6, 0.25, 12]],
    keys: [{ at: T_ALARM + 59.4, mode: 'look', actor: 'nora', eye: [-137.2, 1.7, -2.3], bone: 'chest', smooth: 0.15 }],
  });
  // D1 · Toby menarik daun pintu kiri sambil berbisik keras "Nona?! Siapa yang ngejar—"
  b.shot(TS_SCR + 0.6, {
    label: 'Toby: Nona?! — menarik pintu',
    focal: 40,
    aperture: 4,
    keys: [{ at: TS_SCR + 0.6, mode: 'look', actor: 'toby', eye: [-130.4, 1.55, -3.5], bone: 'head', smooth: 0.2 }],
  });
  // D3 · wide dari dalam: Nora memotong "Tutup pintunya. Sekarang." — daun kanan dibanting rapat
  b.shot(TS_SCR + 2.55, {
    label: 'Pintu kandang ditutup',
    focal: 24,
    aperture: 8,
    keys: [{ at: TS_SCR + 2.55, mode: 'point', eye: [-133.6, 2.0, -2.0], target: [-126.0, 1.6, -2.0] }],
  });
  // D2 · close-up Nora sesudahnya: napas tersengal, mendekap tas
  b.shot(TS_SCR + 4.6, {
    label: 'Nora — napas tertahan',
    focal: 50,
    aperture: 2.8,
    keys: [{ at: TS_SCR + 4.6, mode: 'look', actor: 'nora', eye: [-127.5, 1.55, -3.6], bone: 'head', smooth: 0 }],
  });
  // O3 · POV Toby lewat celah pintu: geng di ujung tepi danau, melambat & menyisir di seberang peternakan
  b.shot(T_ALARM + 68.4, {
    label: 'POV celah pintu — geng menyisir',
    focal: 85,
    aperture: 5.6,
    keys: [{ at: T_ALARM + 68.4, mode: 'look', actor: 'jack', eye: [-126.75, 1.62, -2.27], bone: 'chest', smooth: 0.4 }],
  });
  // D5 · di dalam: Toby menempel di celah pintu, Nora menahan napas
  b.shot(T_ALARM + 73.0, {
    label: 'Menahan napas — two-shot',
    focal: 35,
    aperture: 4,
    keys: [{ at: T_ALARM + 73.0, mode: 'point', eye: [-133.2, 1.7, -3.7], target: [-127.2, 1.35, -2.2] }],
  });
  // V1 · close-up Nora mendengar derap menjauh ke utara
  b.shot(T_ALARM + 77.0, {
    label: 'Nora mendengar derap menjauh',
    focal: 55,
    aperture: 2.8,
    keys: [{ at: T_ALARM + 77.0, mode: 'look', actor: 'nora', eye: [-127.9, 1.5, -4.0], bone: 'head', smooth: 0 }],
  });
  // O4 · wide tinggi dari sisi kandang: geng melintas jauh di jalan utara, pintu kandang tetap rapat
  b.shot(T_ALARM + 81.0, {
    label: 'Geng melintas di jalan utara — kandang tertutup',
    focal: 45,
    aperture: 11,
    keys: [{ at: T_ALARM + 81.0, mode: 'point', eye: [-118.0, 7.0, 12.0], target: [-112.0, 1.5, -45.0] }],
  });
  // V · close-up penutup Nora mendengar derap menjauh → hitam
  b.shot(T_ALARM + 90.0, {
    label: 'Close-up Nora — hitam',
    focal: 55,
    aperture: 2.8,
    exposureKeys: [
      [T_ALARM + 92.4, 0],
      [T_ALARM + 93.8, -9],
    ],
    keys: [{ at: T_ALARM + 90.0, mode: 'look', actor: 'nora', eye: [-127.9, 1.5, -4.0], bone: 'head', smooth: 0 }],
  });

  return b.build(T_ALARM + 94.0, { aspect: '2.39:1', mood: 'chase', summary: 'Cold open: Nora menyelinap keluar dari Benteng Redrock membawa tas, dikejar geng Kane sampai ke kota.' });
}
