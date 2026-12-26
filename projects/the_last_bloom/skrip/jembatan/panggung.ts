/**
 * Jembatan · tempat dan pemain. Letak relatif ke titik tumpu papan di sisi selatan Jembatan Redrock: +z ke air terjun, +x ke
 * benteng, y = 0 di lantai jembatan. Waktu dalam frame film (24 per detik).
 */
import * as T from 'three';
import { solidBox } from 'rigmo/sim/acting/anatomy';
import type { Line } from 'rigmo/sim/acting/dialog';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { HangRope, Pendant, WristBonds } from 'rigmo/studio/acting/ropes';
import { Stage } from 'rigmo/studio/acting/stage';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import LINES from './ucapan.json';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export type LineId = keyof typeof LINES;
export const stage = new Stage<LineId>({ id: 'tlb_01_jembatan', origin: [149.2, 3.2, 26], pace: 1, seed: 1887, lines: LINES as unknown as Record<LineId, Line> });
export const { show, bursts, cue, inSet, world, origin: ORIGIN } = stage;
export const { say, secs, queue, on } = stage.dialog;
export const { prop } = stage.things;

/* ───────── Ukuran ───────── */

/** Papan: sisi atasnya, ujung dalam (tempat sersan) dan ujung luar (tempat Jack). Bertumpu di tepi luar gelagar jembatan. */
export const PLANK = { top: 0.62, inner: -2.3, outer: 2.42, wide: 0.32, pivot: 0.5 };
/** Tempat Jack dan sersan berdiri di papan. */
export const JACK_Z = 2.27, SERGEANT_Z = -1.78;
/** Balok gantungan di atas kepala Jack, dan titik ikatan talinya. */
export const BOOM = { y: 4.42, from: -1.35, to: 2.78 }, KNOT: V3 = [0, 4.34, 2.52];
export const lever = stage.lever({ y: 0.56, z: PLANK.pivot }, PLANK.outer, 0.022);

/* ───────── Benda padat di sekitarnya (pagar, tiang, dan gelagar jembatan yang ada di map) ───────── */
const X0 = 134 - 149.2, X1 = 178 - 149.2;
for (const s of [1, -1]) {
  const rail = s > 0 ? -0.15 : -6.85, truss = s > 0 ? 0.25 : -7.25;
  stage.solids.push(solidBox('pagar atas', [(X0 + X1) / 2, 1.04, rail], [X1 - X0, 0.08, 0.08]), solidBox('pagar bawah', [(X0 + X1) / 2, 0.53, rail], [X1 - X0, 0.06, 0.06]), solidBox('gelagar', [(X0 + X1) / 2, 0.275, truss], [X1 - X0, 0.55, 0.5]));
  for (let x = X0 + 0.5; x <= X1 - 0.5; x += 2.2) if (Math.abs(x) < 9) stage.solids.push(solidBox('tiang pagar', [x, 0.525, rail], [0.08, 1.05, 0.08]));
  for (let x = X0 + 3.5; x < X1 - 3; x += 2.6) if (Math.abs(x) < 9) stage.solids.push(solidBox('penggantung', [x, 4.3, truss], [0.14, 7.6, 0.14]));
}
stage.solids.push(solidBox('lantai jembatan', [(X0 + X1) / 2, -0.3, -3.3], [X1 - X0, 0.6, 8.4]));

/* ───────── Pemain ───────── */

export const jack: Human = stage.person('jack', { look: 'farmer_jack', x: 0, y: PLANK.top, z: JACK_Z, yaw: 180, scale: 1, seed: 1, stride: 3, spot: false, space: lever.on((t) => jack.get('z', t)) });
export const sergeant: Human = stage.person('sersan', { look: 'redrock_sergeant', x: 0, y: PLANK.top, z: SERGEANT_Z, yaw: 0, scale: 1.1, seed: 4, stride: 3, spot: false, space: lever.on((t) => sergeant.get('z', t)) });
/** Kapten datang dari arah benteng (+x) dan berhenti di pagar, di sebelah papan. */
export const captain = stage.person('kapten', { look: 'redrock_captain', x: 15, z: -2.3, yaw: -90, scale: 1.05, seed: 7, stride: 3.4 });
/** Prajurit paling muda, berdiri di pagar dekat papan. */
export const recruit = stage.person('rekrut', { look: 'redrock_recruit', x: 2.75, z: -0.8, yaw: -26, scale: 0.95, seed: 9, stride: 3 });
/** Laju jalan kapten, meter per frame: 1,2 m per detik. */
export const PACE = 0.05;

/** Tali di leher Jack, ikatan tangannya, dan botol di dadanya. */
const all = { from: -30, to: 1e6 };
export const noose = new HangRope(stage, jack, { ...all, beam: KNOT, slack: 0.1, side: 32, wind: 0.45, set: () => show.find('jack').f(0) });
export const bonds = new WristBonds(stage, jack, all);
export const bottle = new Pendant(stage, jack, medicineBottle, { ...all, length: 0.15 });

/* ───────── Jari Jack ───────── */

/**
 * Sekali tarikan di simpul, mulai frame `t`: mencubit ujung tali, menarik sampai gemetar, terlepas, lalu mencari lagi. `give` = meter
 * tali yang benar-benar keluar dari simpulnya. Selesai sekitar 34 frame kemudian, siap untuk tarikan berikutnya.
 */
export function tug(t: number, give = 0, hard = 1) {
  const [, right] = jack.hands;
  jack.wrist(t, 'R', { flex: 4, dev: -7 }, 12).hand(t + 2, 'L', 'cakar', 9, { flex: -12 }).pose(t, { twist: -2.4 * hard, side: 1.6 * hard }, 12, 'soft');
  right.ch.flex.buzz(t + 9, t + 19, 2.2 * hard, 9, t); right.ch.dev.buzz(t + 9, t + 19, 1.6 * hard, 7.4, t + 2);
  bonds.strain.to(t, hard, 11, 'soft');
  if (give) bonds.tail.to(t + 10, bonds.tail.goal(t) + give, 5, 'soft');
  // Terlepas, tangannya kembali, mencubit lebih dekat ke simpul.
  jack.hand(t + 18, 'R', 'cakar', 5, { flex: 14 }).hand(t + 24, 'R', 'cubit', 8, { flex: 34 }).hand(t + 19, 'L', 'santai', 10, { flex: -4 }).pose(t + 18, { twist: 0, side: 0 }, 11, 'soft');
  bonds.grab.to(t + 18, 0, 4, 'soft'); bonds.grab.to(t + 28, 1, 5, 'soft'); bonds.strain.to(t + 18, 0.15, 7, 'soft');
  cue(t + 3, 'serat', 0.6 * hard);
}
/** Semua jari berhenti dan menutup ujung talinya. */
export function freeze(t: number) {
  jack.hand(t, 'R', 'cengkeram', 4, { flex: 22 }).hand(t + 1, 'L', 'kepal', 5, { flex: 0 });
  bonds.strain.to(t, 0, 4, 'soft');
}
