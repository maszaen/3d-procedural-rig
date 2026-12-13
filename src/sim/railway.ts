/** Granite City → Dust Creek → celah tambang → Dry Mesa → pelabuhan Belle Rive.
 * +z ke jurang. Jarak sepanjang rel dalam meter, diukur dari sambungan jalur selatan.
 */
import { Kit } from './kit';
import { RailCurve } from './railCurve';
import { crate, barrel, lamp, wagon } from './props';

export const TRACK_X = 85.2;
export const SIDING_X = TRACK_X + 5.2;
export const END_Z = 28;
export const VIADUCT = { start: 50, end: 446, spans: 9 };
export const NORTH_BORE = { start: 212, end: 316 };
export const BORE = { start: 468, end: 692 };
export const TURN_Z = 728;
export const TURN_R = 154;
export const GRANITE_Z = TURN_Z + TURN_R;
const centerX = TRACK_X - TURN_R;
const yardEnd = -346;
const straight = TURN_Z - END_Z;
const exitArc = straight + TURN_R * Math.PI / 2;
export const SOUTH_LENGTH = exitArc + centerX - yardEnd;
const BEND_Z = -145;
const RADIUS = 120;
const BEND_X = TRACK_X + RADIUS;
export const LINE_Z = BEND_Z - RADIUS;
const PORT_X = 1148; // Lokomotif masih di ruas lurus saat berhenti di Port Freight.
const tangent = END_Z - BEND_Z;
const curveEnd = tangent + Math.PI * RADIUS / 2;
export const LINE_LENGTH = curveEnd + PORT_X - BEND_X;
export const RAIL_ROADS: Array<[number, number, number, number]> = [
  [58, -132, 78, -127], // pelataran tambang
  [1067, LINE_Z + 5, 1073, -195],
  [1114, LINE_Z + 5, 1124, -195],
  [1026, LINE_Z + 12, 1124, LINE_Z + 17],
];

type Point = { x: number; z: number };
export function mainLine(s: number): Point {
  if (s <= tangent) return { x: TRACK_X, z: END_Z - s };
  if (s >= curveEnd) return { x: BEND_X + s - curveEnd, z: LINE_Z };
  const a = (s - tangent) / RADIUS;
  return { x: BEND_X - RADIUS * Math.cos(a), z: BEND_Z - RADIUS * Math.sin(a) };
}

function mainDistance(x: number, z: number) {
  const north = x >= BEND_X ? Math.hypot(Math.max(0, x - PORT_X), z - LINE_Z)
    : z < BEND_Z ? Math.abs(Math.hypot(x - BEND_X, z - BEND_Z) - RADIUS) : Infinity;
  const south = x <= centerX ? Math.hypot(Math.max(0, yardEnd - x), z - GRANITE_Z)
    : z > TURN_Z ? Math.abs(Math.hypot(x - centerX, z - TURN_Z) - TURN_R) : Infinity;
  const middle = Math.hypot(x - TRACK_X, Math.max(0, BEND_Z - z, z - TURN_Z));
  return Math.min(north, middle, south);
}

/** Dari Dust Creek ke selatan (+z), kanan pengemudi = barat (−x).
 * Titik singgung menerus posisi dan arah, jarak s dalam meter. */
export function southLine(s: number): Point {
  if (s <= straight) return { x: TRACK_X, z: END_Z + s };
  if (s >= exitArc) return { x: centerX - (s - exitArc), z: GRANITE_Z };
  const a = (s - straight) / TURN_R;
  return { x: centerX + TURN_R * Math.cos(a), z: TURN_Z + TURN_R * Math.sin(a) };
}

export function sidingX(z: number) {
  const t = Math.min(1, Math.max(0, (z + 114) / 60));
  return TRACK_X + (SIDING_X - TRACK_X) * t * t * (3 - 2 * t);
}

// Seksi pendek pada kurva, batangan panjang di lintasan lurus. Semua balok
// mengikuti sumbu +z lokal. Bantalan wesel berbagi alas dengan jalur utama.
function section(kit: Kit, a: Point, b: Point, branch = false, suspended = false) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  kit.withLocal((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z), () => {
    if (suspended) kit.slab('deckDark', 0, 0, 4.2, len, 0.06, 0.38, 'deck');
    else {
      kit.walk('gravel', 0, 0, 3.6, len + 0.08, branch ? 0.058 : 0.06, 'deck', false);
      kit.box('gravel', 0, 0, 0, 3.6, branch ? 0.058 : 0.06, len + 0.08, 0, 0);
    }
    const n = Math.round(len / 0.66);
    for (let i = 0; i < n; i++) {
      const z = len * ((i + 0.5) / n - 0.5);
      const p = kit.toWorld(0, z);
      const turnout = p.z > TURN_Z && p.z < TURN_Z + 36 && Math.abs(p.x - TRACK_X) < 10
        ? graniteReturn : p.x > REDROCK_JOIN && p.x < REDROCK_JOIN + 36 && Math.abs(p.z - LINE_Z) < 10
        ? portReturn : null;
      if (branch && mainDistance(p.x, p.z) < (turnout ? 2.6 : 0.35)) continue;
      // Satu deret bantalan memanjang di bawah kedua pasang rel hingga berpisah.
      const gap = !branch && turnout ? turnout.distance(p.x, p.z, 2.6) : 0;
      const extra = gap < 2.6 ? gap : 0;
      kit.box('deckDark', extra / 2, branch ? 0.058 : 0.06, z, 2.6 + extra, 0.08, 0.24, 0, 0);
    }
    for (const side of [-1, 1]) {
      kit.box('rail', side * 0.72, branch ? 0.138 : 0.14, 0, 0.08, 0.12, len + 0.04, 0, 0);
    }
  });
}

// Dari peron Granite City arah barat, kiri masinis adalah +z. Lewati
// kampung barat, kebun selatan, lalu kembali dari timur ke mulut terowongan.
// Pasangan titik kendali segaris menjaga tangen di setiap sambungan.
const graniteReturn = new RailCurve(southLine(SOUTH_LENGTH), [
  [-407, GRANITE_Z, -452, 921, -452, 981],
  [-452, 1046, -397, 1098, -296, 1098],
  [-225, 1098, -145, 1106, -52, 1096],
  [59.6, 1084, 123, 1026, 123, 934],
  [123, 853, TRACK_X, TURN_Z + 71, TRACK_X, TURN_Z],
]);

// Keluar dari terminal timur menuju kiri (-z) di sepanjang muara.
// Lengkung mengikuti kaki bukit dan melewati sisi selatan oasis.
export const REDROCK_JOIN = NORTH_BORE.end + 34;
const redrockApproach = LINE_LENGTH - (PORT_X - REDROCK_JOIN);
const portReturn = new RailCurve(mainLine(LINE_LENGTH), [
  [1194, LINE_Z, 1230, -305, 1230, -354],
  [1230, -412, 1176, -443, 1111, -443],
  [1031, -443, 978, -399, 879, -399],
  [761, -399, 730, -334, 618, -334],
  [497, -334, REDROCK_JOIN + 101, LINE_Z, REDROCK_JOIN, LINE_Z],
]);
export const foothillZ = portReturn.northernEdge(REDROCK_JOIN, 1140, LINE_Z);

export function railDistance(x: number, z: number) {
  const d = mainDistance(x, z);
  return z > 0 ? graniteReturn.distance(x, z, d) : portReturn.distance(x, z, d);
}

// Satu jalur melalui setiap terowongan. Di tiap kota, kereta
// hanya sekali melalui peron sebelum kembali ke wesel masuk.
export const REDROCK_MERGE = LINE_LENGTH + portReturn.length;
export const SOUTH_START = REDROCK_MERGE + redrockApproach;
export const GRANITE_MERGE = SOUTH_START + SOUTH_LENGTH + graniteReturn.length;
export const ROUTE_LENGTH = GRANITE_MERGE + straight;
export function railPoint(distance: number) {
  const d = ((distance % ROUTE_LENGTH) + ROUTE_LENGTH) % ROUTE_LENGTH;
  if (d <= LINE_LENGTH) return mainLine(d);
  if (d < REDROCK_MERGE) return portReturn.at(d - LINE_LENGTH);
  if (d <= SOUTH_START) return mainLine(SOUTH_START - d);
  if (d <= SOUTH_START + SOUTH_LENGTH) return southLine(d - SOUTH_START);
  if (d < GRANITE_MERGE) return graniteReturn.at(d - SOUTH_START - SOUTH_LENGTH);
  return southLine(ROUTE_LENGTH - d);
}

export const STOPS: [string, number][] = [
  ['Dust Creek', END_Z], ['Silver Cut', END_Z + 130],
  ...([['Dry Mesa', 551], ['Belle Rive', 1050], ['Port Freight', 1094]] as const)
    .map(([name, x]): [string, number] => [name, LINE_LENGTH - (PORT_X - x)]),
  ['Silver Cut', SOUTH_START - END_Z - 130],
  ['Dust Creek', SOUTH_START - END_Z],
  ['Granite City', SOUTH_START + SOUTH_LENGTH - 134],
];

export const DWELL = 60;
const acceleration = 0.68;
let duration = 0;
export const timetable = STOPS.map(([name, start], i) => {
  const distance = (STOPS[i + 1]?.[1] ?? ROUTE_LENGTH + STOPS[0][1]) - start;
  const speed = Math.min(10, Math.sqrt(acceleration * distance));
  const ramp = speed / acceleration;
  const run = distance / speed + ramp;
  const arrival = duration;
  duration += DWELL + run;
  return { name, start, arrival, distance, speed, ramp, run };
});
export const PERIOD = duration;

/** Titik acuan di tengah rangkaian penumpang. Dapat di-scrub tanpa integrasi per frame. */
export function serviceAt(seconds: number) {
  const lap = Math.floor(seconds / PERIOD);
  const time = seconds - lap * PERIOD;
  let i = timetable.length - 1;
  while (i && time < timetable[i].arrival) i--;
  const { arrival, start, name, speed, distance, ramp, run } = timetable[i];
  const t = time - arrival - DWELL;
  const s = start + lap * ROUTE_LENGTH;
  if (t <= 0) return { s, speed: 0, stop: name, remaining: -t };
  const u = Math.min(t, run - t);
  const travel = u < ramp ? 0.5 * acceleration * u * u : speed * (u - ramp / 2);
  return { s: s + (t < run / 2 ? travel : distance - travel), speed: Math.min(speed, acceleration * u), stop: null, remaining: 0 };
}

function depot(kit: Kit, x: number, z: number, text: string, freight: boolean) {
  kit.withLocal(x, z, 0, () => {
    const w = freight ? 21 : 12;
    kit.walk('deck', 0, 0, w + 8, 3.4, 0.4, 'boardwalk');
    kit.box(freight ? 'brick' : 'wallRed', 0, 0, 5, w, 4, 6.6);
    kit.solid(0, 5, w, 6.6, 0, 5.4);
    kit.gable('wallCream', 'roofDark', 0, 5, w, 6.6, 4, 1.75, 0.8, false);
    kit.boxC('roofTin', 0, 3.7, 0, w + 1, 0.14, 3.7, -0.12);
    for (const s of [-1, 1]) {
      kit.box('post', s * (w / 2 - 0.35), 0.4, -1.3, 0.16, 3.1, 0.16);
      kit.solid(s * (w / 2 - 0.35), -1.3, 0.18, 0.18);
      lamp(kit, s * (w / 2 + 3), 1.2, 0.4);
      kit.withLocal(0, 5 + s * 3.31, s === 1 ? 0 : Math.PI, () => {
        kit.sign(text, 0, 3.06, 0.06, w * 0.66, 0.68, 'gold');
        kit.door(0, 0.3, 0, freight ? 3.8 : 1.8, 2.3, true);
        for (const side of [-1, 1]) kit.win(side * w * 0.32, 1.2, 0, 1.45, 1.35);
      });
    }
    for (let i = 0; i < 3; i++) crate(kit, w / 2 + 1, 0.4, i - 1, 0.8);
    barrel(kit, -w / 2 - 1, 0.4, 0);
  });
}

// Tuas dan penanda wesel di tepi jalur tunggal, di luar ruang bebas gerbong.
function switchStand(kit: Kit, x: number, z: number, yaw: number) {
  kit.withLocal(x, z, yaw, () => {
    for (const dz of [-0.28, 0.28]) kit.box('deckDark', 2.04, 0, dz, 1.98, 0.13, 0.2);
    kit.box('metal', 1.65, 0.13, 0, 2.2, 0.05, 0.09);
    kit.box('metal', 2.63, 0.13, 0, 0.51, 0.46, 0.63);
    kit.cyl('rail', 2.63, 0.59, 0, 0.05, 1.17, 8);
    kit.boxC('metal', 2.63, 0.74, 0.28, 0.09, 0.91, 0.08, 0.94);
    kit.blob('brass', 2.63, 1.03, 0.66, 0.11, 1, 1);
    kit.box('fireRed', 2.63, 1.36, 0, 0.64, 0.31, 0.075);
    kit.box('trim', 2.63, 1.36, 0, 0.12, 0.31, 0.09);
    kit.solid(2.63, 0, 0.53, 0.65, 0, 1.76);
  });
}

export function buildRailway(kit: Kit) {
  kit.setFrame(0, 0, 0);
  section(kit, mainLine(0), mainLine(tangent));
  const n = 80;
  for (let i = 0; i < n; i++) {
    const at = (k: number) => mainLine(tangent + (curveEnd - tangent) * k / n);
    section(kit, at(i), at(i + 1));
  }
  section(kit, mainLine(curveEnd), mainLine(LINE_LENGTH));
  for (let z = -114; z < -54; z += 2) {
    section(kit, { x: sidingX(z), z }, { x: sidingX(z + 2), z: z + 2 }, true);
  }
  section(kit, { x: SIDING_X, z: -54 }, { x: SIDING_X, z: 18 }, true);
  const atZ = (z: number) => ({ x: TRACK_X, z });
  section(kit, atZ(END_Z), atZ(VIADUCT.start));
  section(kit, atZ(VIADUCT.start), atZ(VIADUCT.end), false, true);
  section(kit, atZ(VIADUCT.end), atZ(TURN_Z));
  for (let i = 0; i < 100; i++) {
    const at = (n: number) => southLine(straight + (exitArc - straight) * n / 100);
    section(kit, at(i), at(i + 1));
  }
  section(kit, southLine(exitArc), southLine(SOUTH_LENGTH));
  for (const curve of [graniteReturn, portReturn]) {
    const count = Math.ceil(curve.length / 2);
    let a = curve.at(0);
    for (let i = 1; i <= count; i++) {
      const b = curve.at(curve.length * i / count);
      // Dekati wesel dengan bantalan bersama dan hindari bidang bertumpuk.
      section(kit, a, b, i > count - 18);
      a = b;
    }
  }
  switchStand(kit, TRACK_X, TURN_Z - 1.5, 0);
  switchStand(kit, REDROCK_JOIN - 1.5, LINE_Z, Math.PI / 2);
  // Sepur langsir untuk memindahkan lokomotif di terminal tanpa memutar kereta.
  const yard = (x: number) => {
    const t = Math.min(1, (x + 332) / 55, (-90 - x) / 55);
    return { x, z: GRANITE_Z - 5.5 * t * t * (3 - 2 * t) };
  };
  for (let x = -332; x < -90; x += 2) section(kit, yard(x), yard(x + 2), true);
  kit.box('fireRed', SIDING_X, 0.82, 17, 2.35, 0.29, 0.23);
  for (const s of [-1, 1]) kit.box('post', SIDING_X + s * 0.72, 0, 17, 0.23, 1.16, 0.25);
  kit.solid(SIDING_X, 17, 2.4, 1);

  // Lengkung balik untuk langsir di sisi utara terminal pelabuhan.
  const loop = (x: number) => {
    const t = Math.min(1, (x - 900) / 60, (1100 - x) / 60);
    return { x, z: LINE_Z - 5.2 * t * t * (3 - 2 * t) };
  };
  for (let x = 900; x < 1100; x += 2) section(kit, loop(x), loop(x + 2), true);

  // Dek bongkar bijih, terhubung ke jalan gerobak dari tambang.
  kit.walk('deck', TRACK_X - 5, -130, 6, 18, 0.42, 'deck');
  kit.withLocal(79, -136, Math.PI / 2, () => kit.sign('SILVER CUT', 0, 2.6, 0.1, 3.6, 0.64));
  for (const z of [-137.5, -134.5]) kit.box('post', 79, 0.42, z, 0.14, 2.5, 0.14);
  for (let i = 0; i < 5; i++) crate(kit, 80, 0.42, -122 - i, 0.92);
  depot(kit, 551, LINE_Z + 3.6, 'DRY MESA', false);
  depot(kit, 1050, LINE_Z + 3.6, 'BELLE RIVE', false);
  depot(kit, 1094, LINE_Z + 3.6, 'PORT FREIGHT', true);
  wagon(kit, 1109, LINE_Z + 9, Math.PI);
  // Isyarat masuk sebelum wesel, di luar lebar gerbong.
  for (const [x, z] of [[TRACK_X - 3, -116], [890, LINE_Z + 3], [1110, LINE_Z + 3]]) {
    kit.cyl('post', x, 0, z, 0.1, 5.2, 8);
    kit.box('fireRed', x + 0.7, 4.65, z, 1.65, 0.32, 0.09);
    kit.box('trim', x + 1.2, 4.64, z, 0.19, 0.34, 0.11);
    kit.solid(x, z, 0.26, 0.26);
  }
}
