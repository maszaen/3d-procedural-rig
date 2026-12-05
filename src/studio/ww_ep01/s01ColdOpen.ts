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
    nora: { x: -129.4, z: -2.9, heading: 90, pose: 'hold', expression: 'tense' },
    toby: { x: -127.0, z: -1.6, heading: -90, pose: 'hold', expression: 'fear' },
  },
  horses: {
    noraH: { x: -131.2, z: -2.0, heading: -90 },
  },
};

const GALLOP = 7.6;
/** [x, z, kecepatan, lead opsional (detik; negatif = tunggu lebih lama sebelum waypoint berikutnya)] */
type Leg = [number, number, number, number?];
/** Jalur berpacu: ngarai lurus ke selatan → tikungan → jembatan → perlintasan → Jalan Tepi Danau. */
const CANYON_ROUTE: Leg[] = [
  [219.6, 8.0, GALLOP],
  [204.0, 22.4, GALLOP],
  [86.0, 22.5, GALLOP],
];
/**
 * Nora: ngarai → jembatan → perlintasan → Jalan Tepi Danau → belok ke jalan silang (x≈0) → Main Street ke barat →
 * jembatan sungai kecil → peternakan → melesat masuk KANDANG (pintu timur, (−126, −2)) → rem penuh di lorong.
 */
const NORA_ROUTE: Leg[] = [
  ...CANYON_ROUTE,
  [40.0, 22.4, GALLOP],
  [9.0, 22.2, GALLOP, 1.0],
  [1.6, 13.5, 6.4, 0.5],
  [-0.4, 2.6, 6.6, 0.5],
  [-14.0, 0.8, GALLOP],
  [-50.0, 0.0, GALLOP, 0.6],
  [-71.0, 0.0, GALLOP, 0.3],
  [-90.0, 0.0, GALLOP, 0.3],
  [-112.0, -1.7, GALLOP],
  [-134.0, -2.0, GALLOP],
];
/** Pengejar setelah ngarai: tepi danau → kehilangan jejak di simpang jalan silang (melambat mencari) → lanjut ke barat. */
const LAKE_SEARCH: Leg[] = [
  [12.0, 22.4, 3.6, 0.4],
  [-2.0, 22.6, 2.0, 0.3],
  [-14.0, 22.4, 2.6, 0.4],
];
/**
 * Pengejar dari tepi danau barat → ujung barat Main Street → LANGSUNG ke utara lewat jalur hutan (tidak menyeberang
 * jembatan peternakan) → jembatan sungai utara (z −45) → Jalan Utara Peternakan → kota pegunungan Pinecrest. Mereka kehilangan jejak Nora.
 */
const TO_COAL = (v: number, dz = 0): Leg[] => [
  [-56.0, 21.0 + dz, v],
  [-65.5, 8.0 + dz * 0.5, v, 0.4],
  [-68.4, -4.0, v, 0.4],
  [-68.4, -38.0, v, 0.5],
];
/** Dari jalur hutan (−68.4, −38): belok barat menyeberang jembatan sungai utara → Pinecrest. */
const TO_COAL_WEST = (v: number, dz = 0): Leg[] => [
  [-72.0, -45.0 + dz * 0.3, v, 0.3],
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
const D_CRASH1 = 13.8;
const D_BRIDGE = 25.4;
const D_STOP = 62.0;
const D_JACK_RESUME = 48.2;
const D_R2_RESUME = 49.4;
/** Masuk Main Street sampai titik tengah jalan; perintah lurus ke barat dikirim saat benar-benar tiba (D_JACK_MAIN / D_R2_MAIN). */
const TOWN_IN: Leg[] = [[60.0, 0.2, GALLOP]];
const PURSUIT_ROUTE: Leg[] = [...CANYON_ROUTE, ...TOWN_IN];

/**
 * Kirim waypoint berurutan; waypoint berikutnya dikirim `lead` detik SEBELUM perkiraan tiba di waypoint sekarang,
 * sehingga kuda tidak pernah mengerem di tengah jalan. Mengembalikan perkiraan detik tiba di waypoint terakhir.
 */
function route(b: SceneBuilder, h: string, t0: number, from: [number, number], legs: Leg[], lead = 1.5, until = Infinity) {
  let t = t0;
  let [px, pz] = from;
  legs.forEach(([x, z, v, legLead], i) => {
    if (t < until) b.ride(h, t, x, z, v, v > 5);
    const d = Math.hypot(x - px, z - pz);
    t += d / v - (i < legs.length - 1 ? legLead ?? lead : 0);
    px = x;
    pz = z;
  });
  return t;
}

let TS_SCR = 0;
let T_TOBY_END = 0;
let T_NORA_END = 0;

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
  // Toby: bocah kandang, sedang bekerja di halaman belakang istal (lorong belakang Main Street)
  cast(b, 'toby', { x: 45.4, z: 18.9, heading: 180, pose: 'inspect', expression: 'neutral' });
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
  b.act('guard', T(2.4), 'draw', 'angry', 30);
  b.act('guard', T(3.1), 'point', 'angry', 30);
  b.sfx(T(3.6), 'gunshot', 1.0);
  b.sfx(T(4.6), 'gunshot', 0.95);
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
  route(b, 'noraH', T(5.0), [221.6, -59.7], NORA_ROUTE);
  b.act('nora', T(3.8), 'hold', 'serious', 0);
  // mundur dari tiang tambat lalu memutar ke gerbang
  const GATE_IN: Leg = [219.5, -80.0, 3.2, -0.6];
  const GATE_OUT: Leg = [219.5, -66.0, 6.4, 0];
  route(b, 'riderH', T(3.1), [216.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE], 1.2, T(D_CRASH1));
  route(b, 'jackH', T(3.9), [214.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE], 1.2, T(D_CRASH1));
  route(b, 'rider2H', T(4.6), [218.6, -91.4], [GATE_IN, GATE_OUT, ...PURSUIT_ROUTE], 1.2, T(D_CRASH1));
  b.say('jack', T(4.2), 's01_03');

  /* ───────── tembak-menembak sambil berpacu; kuda penunggang 1 tumbang → yang di belakang mengerem & memutar ───────── */
  // pengejar membalas tembak sambil berpacu
  b.act('rider', T(6.3), 'aimFwd', 'angry', 0);
  b.sfx(T(6.8), 'gunshot', 0.8);
  b.sfx(T(7.4), 'gunshot', 0.75);
  b.act('rider', T(7.9), 'hold', 'angry', 0);
  b.act('jack', T(8.8), 'aimFwd', 'angry', 0);
  b.sfx(T(9.3), 'gunshot', 0.85);
  b.sfx(T(10.1), 'gunshot', 0.8);
  b.act('jack', T(10.6), 'hold', 'serious', 0);
  b.act('nora', T(9.4), 'hold', 'tense', 0);
  b.say('rider', T(6.3), 's01_05');
  b.act('nora', T(11.2), 'hold', 'angry', 0);
  b.say('nora', T(11.4), 's01_06');
  // Nora menoleh di pelana, mencabut pistol, menembak kuda pengejar terdepan → kuda itu tumbang
  b.act('nora', T(D_CRASH1 - 1.4), 'aim', 'angry', 0);
  b.sfx(T(D_CRASH1 - 0.8), 'gunshot', 0.95);
  b.sfx(T_FIRE, 'gunshot', 1.0);
  b.horseDo('riderH', T(D_CRASH1), 'ragdoll', 1, 0.1);
  b.act('nora', T(D_CRASH1 + 0.4), 'hold', 'serious', 0);
  const afterCanyon = (v: number): Leg[] => [[219.6, 8.0, v], [204.0, 22.4, v], [86.0, 22.5, v], [40.0, 22.6, v]];
  // keduanya mengerem penuh hampir bersamaan (jarak antar kuda tetap terjaga), diam sejenak, lalu memutar lebar
  // menghindari kuda tumbang (≈220.2, −26.9), penunggang terlempar (≈219.6, −31.5) & batu (215.2, −35) / (223.1, −17)
  // TANPA berhenti: Jack langsung membelok ke kanan (timur), rider2 ke kiri (barat) melewati kuda tumbang & penunggang
  // terlempar, lalu kembali ke tengah ngarai dan terus memacu
  route(b, 'jackH', T(D_CRASH1 + 0.15), [219.5, -45.0], [[223.4, -37.0, 6.6, 0.3], [223.3, -24.5, 6.8, 0.1], [220.0, -15.5, 7.2], ...afterCanyon(7.2)]);
  route(b, 'rider2H', T(D_CRASH1 + 0.35), [219.6, -48.5], [[217.5, -40.0, 6.6, 0.5], [217.5, -24.0, 6.8, 0.5], [219.0, -14.0, 6.9], ...afterCanyon(6.9)]);
  b.say('jack', T(D_CRASH1 + 1.6), 's01_07');
  // kehilangan jejak di simpang tepi danau → memacu lagi ke barat menuju jembatan sungai & peternakan
  route(b, 'jackH', T(D_JACK_RESUME), [40.0, 22.6], [...LAKE_SEARCH, ...TO_COAL(GALLOP, 0)], 1.5, T(80.8));
  route(b, 'rider2H', T(D_R2_RESUME), [40.0, 22.6], [...LAKE_SEARCH, ...TO_COAL(7.1, 1.6)], 1.5, T(82.8));
  route(b, 'jackH', T(80.8), [-68.4, -38.0], TO_COAL_WEST(GALLOP, 0));
  route(b, 'rider2H', T(82.8), [-68.4, -38.0], TO_COAL_WEST(7.1, 1.6));

  /* ───────── Jembatan: Jack menembak sambil berpacu dari tanjakan, Nora memacu kudanya ───────── */
  b.sfx(T(D_BRIDGE), 'gunshot', 0.9);
  b.sfx(T(D_BRIDGE + 0.5), 'gunshot', 0.85);
  b.say('nora', T(D_BRIDGE + 0.8), 's01_04');

  /* ───────── KANDANG peternakan: Toby di depan pintu, Nora melesat masuk, rem penuh di lorong, Toby menarik pintu ───────── */
  const TS = T(D_STOP); // detik kuda Nora berhenti penuh di lorong kandang
  TS_SCR = TS;
  b.horseDo('noraH', TS - 1.0, 'slidingStop');
  b.dismount('nora', 'noraH', TS + 0.2, 'front_slide');
  // Toby: bocah kandang, menyapu jerami di depan pintu kandang; dengar tembakan jauh dari jembatan; lihat Nora datang
  b.act('toby', 0, 'inspect', 'neutral', 0);
  b.act('toby', T(D_BRIDGE) + 0.4, 'shockBack', 'surprise', 0);
  b.move('toby', T(D_BRIDGE) + 1.2, -122.6, 2.4, 90);
  b.act('toby', T(D_BRIDGE) + 1.4, 'listen', 'fear', 0);
  b.act('toby', TS - 7.0, 'wave', 'surprise', 0);
  b.move('toby', TS - 3.2, -122.6, 2.4, 90); // jangkar
  b.act('toby', TS - 3.1, 'wave', 'fear', 0); // menyuruh masuk
  // Nora melesat masuk → Toby menyusul ke ambang pintu
  b.move('toby', TS + 0.6, -125.9, -0.6, -90);
  b.act('toby', TS + 0.7, 'hold', 'fear', 0);
  b.move('nora', TS + 1.5, -131.3, -1.1, 90); // jangkar setelah turun
  b.move('nora', TS + 2.6, -129.4, -2.9, 90); // melangkah ke depan kuda, menghadap pintu
  b.act('nora', TS + 1.5, 'hold', 'tense', 0);
  const tTobyEnd = b.say('toby', TS + 1.8, 's01_08');
  T_TOBY_END = tTobyEnd;
  const tNoraEnd = b.say('nora', tTobyEnd + 0.05, 's01_09');
  T_NORA_END = tNoraEnd;
  // Toby menarik daun pintu kiri lalu kanan sampai rapat
  b.move('toby', tNoraEnd + 0.5, -126.0, 0.0, 180);
  b.act('toby', tNoraEnd + 0.3, 'hold', 'fear', 0);
  b.slideDoor('ranchBarnDoorL', tNoraEnd + 0.6, tNoraEnd + 1.8, -2.55);
  b.move('toby', tNoraEnd + 2.4, -126.0, -3.6, 0);
  b.slideDoor('ranchBarnDoorR', tNoraEnd + 2.5, tNoraEnd + 3.6, 2.55);
  b.move('toby', tNoraEnd + 4.6, -127.0, -1.6, -90);
  b.act('toby', tNoraEnd + 4.5, 'hold', 'fear', 0);
  // derap mendekat: Toby merapat ke celah pintu, mengintip
  b.move('toby', tNoraEnd + 7.6, -126.55, -2.0, 90);
  b.act('toby', tNoraEnd + 7.7, 'listen', 'fear', 0);
  b.act('nora', tNoraEnd + 3.8, 'hold', 'tense', 90);
  b.sfx(tNoraEnd + 3.6, 'impact', 0.35); // daun pintu rapat
  b.sfx(TS - 0.4, 'horseWhinny', 0.8); // kuda kandang kaget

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
  // N · pengejar di jembatan — tracking samping rendah, sejajar derap
  b.shot(T_ALARM + 26.7, {
    label: 'Pengejar di jembatan — tracking samping',
    focal: 32,
    aperture: 8,
    shake: 0.18,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 26.7, mode: 'follow', actor: 'jack', offset: [1.2, 0.9, -4.6], bone: 'chest', smooth: 0.3 }],
  });
  // O · crane tinggi dari tepi sungai — jembatan & dua pengejar utuh, tajam
  b.shot(T_ALARM + 28.5, {
    label: 'Crane tinggi — jembatan',
    focal: 60,
    aperture: 16,
    keys: [{ at: T_ALARM + 28.5, mode: 'look', actor: 'jack', eye: [142.0, 15.0, 50.0], smooth: 0.25 }],
  });
  // O2 · insert: Toby di depan kandang peternakan mendengar tembakan dari jembatan, menatap ke timur
  b.shot(T_ALARM + 29.8, {
    label: 'Toby di depan kandang — dengar tembakan',
    focal: 40,
    aperture: 4,
    keys: [{ at: T_ALARM + 29.8, mode: 'look', actor: 'toby', eye: [-118.6, 1.5, 3.6], bone: 'head', smooth: 0.2 }],
  });
  // P · ultrawide depan — menuju kota
  b.shot(T_ALARM + 31.2, {
    label: 'Ultrawide depan — menuju kota',
    focal: 18,
    aperture: 11,
    shake: 0.25,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 31.2, mode: 'follow', actor: 'nora', offset: [-5.0, 0.5, 0.6], smooth: 0.3 }],
  });
  // Q1 · tepi danau — rendah dari promenade, Nora melesat melintas
  b.shot(T_ALARM + 35.8, {
    label: 'Tepi danau — Nora melesat',
    focal: 24,
    aperture: 11,
    keys: [{ at: T_ALARM + 35.8, mode: 'look', actor: 'nora', eye: [25.0, 1.5, 25.4], smooth: 0.25 }],
  });
  // Q2 · tikungan jalan silang: Nora turun dari tepi danau lalu banting ke barat tepat di depan kamera
  b.shot(T_ALARM + 42.2, {
    label: 'Tikungan jalan silang',
    focal: 20,
    aperture: 11,
    shake: 0.08,
    shakeFreq: 6,
    keys: [{ at: T_ALARM + 42.2, mode: 'look', actor: 'nora', eye: [-4.4, 1.3, 6.2], smooth: 0.2 }],
  });
  // Q3 · Main Street ke barat — tracking samping
  b.shot(T_ALARM + 46.4, {
    label: 'Main Street — tracking',
    focal: 28,
    aperture: 8,
    shake: 0.2,
    shakeFreq: 8.5,
    keys: [{ at: T_ALARM + 46.4, mode: 'follow', actor: 'nora', offset: [0.6, 1.0, -4.6], bone: 'chest', smooth: 0.3 }],
  });
  // P1 · pengejar kehilangan jejak di simpang tepi danau — melambat, menoleh mencari
  b.shot(T_ALARM + 49.8, {
    label: 'Pengejar kehilangan jejak',
    focal: 85,
    aperture: 8,
    keys: [{ at: T_ALARM + 49.8, mode: 'look', actor: 'jack', eye: [-3.0, 1.8, 26.2], bone: 'chest', smooth: 0.3 }],
  });
  // N1 · jembatan sungai kecil — low angle dari tepi sungai
  b.shot(T_ALARM + 53.4, {
    label: 'Jembatan sungai — low angle',
    focal: 24,
    aperture: 11,
    jolts: [[T_ALARM + 54.8, 0.15, 12]],
    keys: [{ at: T_ALARM + 53.4, mode: 'look', actor: 'nora', eye: [-69.5, 2.1, -7.6], smooth: 0.2 }],
  });
  // T1 · dari balik bahu Toby: Nora datang menembus gerbang peternakan, Toby melambai menyuruh masuk
  b.shot(T_ALARM + 56.6, {
    label: 'Toby melihat Nora datang',
    focal: 35,
    aperture: 5.6,
    keys: [{ at: T_ALARM + 56.6, mode: 'look', actor: 'nora', eye: [-124.4, 1.75, 3.9], bone: 'chest', smooth: 0.2 }],
  });
  // N2 · dari dalam kandang: Nora melesat masuk lewat pintu besar, rem penuh di lorong menghadap kamera
  b.shot(T_ALARM + 59.4, {
    label: 'Melesat masuk kandang — dari dalam',
    focal: 24,
    aperture: 5.6,
    jolts: [[T_ALARM + 61.2, 0.25, 12]],
    keys: [{ at: T_ALARM + 59.4, mode: 'look', actor: 'nora', eye: [-137.2, 1.7, -2.3], bone: 'chest', smooth: 0.15 }],
  });
  // D1 · Toby menyusul ke ambang pintu: "Nona?! Siapa yang ngejar—" (dari sisi Nora)
  b.shot(TS_SCR + 1.6, {
    label: 'Toby: Nona?!',
    focal: 40,
    aperture: 4,
    keys: [{ at: TS_SCR + 1.6, mode: 'look', actor: 'toby', eye: [-130.4, 1.55, -3.5], bone: 'head', smooth: 0.2 }],
  });
  // D2 · Nora memotong: "Tutup pintunya. Sekarang." (reverse)
  b.shot(T_TOBY_END, {
    label: 'Nora: tutup pintunya',
    focal: 50,
    aperture: 2.8,
    keys: [{ at: T_TOBY_END, mode: 'look', actor: 'nora', eye: [-127.5, 1.55, -3.6], bone: 'head', smooth: 0.2 }],
  });
  // D3 · Toby menarik pintu geser — cahaya senja menyempit
  b.shot(T_NORA_END + 0.3, {
    label: 'Pintu kandang ditutup',
    focal: 24,
    aperture: 8,
    keys: [{ at: T_NORA_END + 0.3, mode: 'point', eye: [-133.6, 2.0, -2.0], target: [-126.0, 1.6, -2.0] }],
  });
  // D4 · hening di dalam: Nora mendekap tas, kuda-kuda gelisah
  b.shot(T_NORA_END + 4.1, {
    label: 'Hening di dalam kandang',
    focal: 55,
    aperture: 2.8,
    keys: [{ at: T_NORA_END + 4.1, mode: 'look', actor: 'nora', eye: [-127.9, 1.5, -4.0], bone: 'head', smooth: 0 }],
  });
  // O3 · POV Toby lewat celah pintu kandang (telefoto): geng sampai ujung barat kota, lalu banting ke utara — tak menoleh ke peternakan
  b.shot(T_ALARM + 73.0, {
    label: 'POV celah pintu — geng berbelok ke utara',
    focal: 85,
    aperture: 5.6,
    keys: [
      { at: T_ALARM + 73.0, mode: 'point', eye: [-126.75, 1.62, -2.0], target: [-70.0, 2.0, 4.0] },
      { at: T_ALARM + 79.0, mode: 'point', eye: [-126.75, 1.62, -2.0], target: [-70.0, 2.2, -12.0] },
    ],
  });
  // D5 · di dalam: Toby menempel di celah pintu, Nora menahan napas mendekap tas
  b.shot(T_ALARM + 79.0, {
    label: 'Menahan napas — two-shot',
    focal: 35,
    aperture: 4,
    keys: [{ at: T_ALARM + 79.0, mode: 'point', eye: [-133.2, 1.7, -3.7], target: [-127.4, 1.35, -2.3] }],
  });
  // O4 · wide tinggi dari sisi kandang: geng melintas jauh di jalan utara, pintu kandang tetap rapat
  b.shot(T_ALARM + 84.0, {
    label: 'Geng melintas di jalan utara — kandang tertutup',
    focal: 45,
    aperture: 11,
    keys: [{ at: T_ALARM + 84.0, mode: 'point', eye: [-118.0, 7.0, 12.0], target: [-112.0, 1.5, -45.0] }],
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
