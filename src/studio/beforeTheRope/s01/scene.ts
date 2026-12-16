/**
 * Before the Rope · Adegan 01 · Silver Cut (Draf 04.4, hlm. 3–4). Kamis 15 September 1887, 10.40.
 * Koreografi + 17 shot. Posisi dan ketukan di marks.ts, properti dan cahaya di set.ts.
 * Rencana shot: docs/before-the-rope/scene01/Rencana-Scene-01.md
 */
import { SceneBuilder, type ShotSpec } from '../../filmKit';
import type { VoiceManifest } from '../../filmKit';
import type { Overrides, V3 } from '../../scene';
import type { Gesture } from '../../cast';
import type { Expression } from '../../../sim/face';
import { actorVisibility } from '../../../sim/filmAnimators';
import { registerOverlay } from '../../filmOverlay';
import { BEAT, CAR, DECK, DURATION, MARK, SILVER_CUT, car } from './marks';
import './set';

const FPS = 24;
const D = DECK.y;
const heading = (from: { x: number; z: number }, to: { x: number; z: number }) =>
  (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;

// Thomas dan Jack hanya terlihat di dalam gerbong selama adegan interior; Jack muncul lagi di dek saat menuduh.
actorVisibility.set(SILVER_CUT, (id, t) => {
  if (id === 'thomas') return t >= 60 && t < 82;
  if (id === 'jack') return (t >= 60 && t < 77.2) || t >= 131;
  return true;
});

// Pembuka gelap 1 detik, akhir: klik borgol → hitam → judul.
registerOverlay(SILVER_CUT, (g, w, h, t) => {
  const fade = t < 1.2 ? 1 - t / 1.2 : t >= BEAT.black ? 1 : 0;
  if (fade <= 0) return;
  g.save();
  g.globalAlpha = fade;
  g.fillStyle = '#0b0b0a';
  g.fillRect(0, 0, w, h);
  if (t >= BEAT.black) {
    const a = Math.min(1, Math.max(0, (t - BEAT.black - 0.6) / 1.1)) * Math.min(1, Math.max(0, (DURATION - 0.4 - t) / 0.8));
    g.globalAlpha = a;
    g.fillStyle = '#eadbbb';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${Math.round(w * 0.048)}px Georgia, "Times New Roman", serif`;
    const title = 'BEFORE THE ROPE';
    const gap = w * 0.012;
    const widths = [...title].map(ch => g.measureText(ch).width);
    let x = (w - widths.reduce((s, v) => s + v, 0) - gap * (title.length - 1)) / 2;
    [...title].forEach((ch, i) => { g.fillText(ch, x + widths[i] / 2, h * 0.5); x += widths[i] + gap; });
  }
  g.restore();
});

export function buildSilverCut() {
  const b = new SceneBuilder(SILVER_CUT, '01 · Silver Cut', { lines: {} } as unknown as VoiceManifest);
  let n = 0;
  /** Pose dengan target IK tangan/kepala (ruang badan: +x kiri, y dari telapak, +z depan; atau dunia). */
  const pose = (actor: string, t: number, p: Gesture, expression: Expression, o: Overrides = {}, extra: { seat?: number; pitch?: number; head?: number; prop?: 'apple' } = {}) => {
    b.keys.push({ id: `${SILVER_CUT}_po${++n}`, kind: 'pose', frame: Math.round(t * FPS), actor, pose: p, expression,
      head: extra.head ?? 0, left: 0, right: 0, ...(Object.keys(o).length ? { overrides: o } : {}),
      ...(extra.seat !== undefined ? { seat: extra.seat } : {}), ...(extra.pitch !== undefined ? { pitch: extra.pitch } : {}),
      ...(extra.prop ? { prop: extra.prop } : {}) });
  };
  const bodyHand = (x: number, y: number, z: number) => ({ target: [x, y, z] as V3, space: 'body' as const });
  const worldHand = (x: number, y: number, z: number) => ({ target: [x, y, z] as V3, space: 'world' as const });
  const at = (actor: string, t: number, m: { x: number; z: number; h: number }, y?: number) => b.move(actor, t, m.x, m.z, m.h, y);

  // ── Pemain ──
  const [tx, tz] = car(-0.42, 0.42); // Thomas di depan meja hitung
  const [jx, jz] = car(0.35, 3.1); // Jack menunggu di dekat rak paket (utara)
  // Parkir tersembunyi: gerbong baru berhenti di detik 52, keduanya dipindah ke dalam sesudahnya (teleport > 8.5 m).
  const PARK_T = { x: 96.0, z: -104.0, h: 0 }, PARK_J = { x: 96.0, z: -99.0, h: 0 };
  b.actor('billy', 'btr_billy', 'Billy Hale', MARK.billy.x, MARK.billy.z, MARK.billy.h, 'idle', 'tense')
    .actor('cole', 'btr_cole', 'Cole Baker', MARK.cole.x, MARK.cole.z, MARK.cole.h, 'idle', 'serious')
    .actor('murphy', 'btr_murphy', 'Murphy', MARK.murphyStart.x, MARK.murphyStart.z, MARK.murphyStart.h, 'idle', 'neutral', 0, D)
    .actor('ellis', 'btr_ellis', 'Ellis · regu barat', 82.4, -128.0, -95, 'idle', 'neutral', 0, D)
    .actor('lee', 'btr_lee', 'Lee · regu barat', 81.0, -125.3, -10, 'idle', 'neutral', 0, D)
    .actor('don', 'btr_don', 'Don · regu barat', 81.3, -131.2, 170, 'idle', 'neutral', 0, D)
    .actor('thomas', 'btr_thomas', 'Thomas Miller', PARK_T.x, PARK_T.z, 0, 'idle', 'serious')
    .actor('jack', 'btr_jack', 'Jack Morgan', PARK_J.x, PARK_J.z, 0, 'idle', 'serious');
  at('thomas', 55.92, PARK_T);
  b.move('thomas', 56.0, tx, tz, 90, CAR.floor);
  at('jack', 55.92, PARK_J);
  b.move('jack', 56.0, jx, jz, -160, CAR.floor);
  b.horse('bay', 'Kuda Billy', 'bay', MARK.bay.x, MARK.bay.z, MARK.bay.h)
    .horse('paint', 'Kuda belang (sewaan)', 'pintoTobiano', MARK.paint.x, MARK.paint.z, MARK.paint.h)
    .horse('spare', 'Kuda cadangan', 'dappleGray', MARK.spare.x, MARK.spare.z, MARK.spare.h);

  // ── Billy: tiga tali di tangan kiri, jam di tangan kanan ──
  const leads = bodyHand(0.17, 1.0, 0.24);
  const reading = { leftArm: leads, rightArm: bodyHand(-0.04, 1.13, 0.3), head: { pitch: -24, yaw: 4 } };
  const holding = { leftArm: leads };
  pose('billy', 0, 'idle', 'tense', holding, { head: 6 });
  pose('billy', BEAT.watch1[0], 'idle', 'tense', reading);
  pose('billy', BEAT.watch1[1], 'idle', 'tense', holding, { head: 10 });
  pose('billy', BEAT.wipe, 'idle', 'tense', { leftArm: leads, rightArm: bodyHand(-0.19, 0.82, 0.06) });
  pose('billy', BEAT.wipe + 0.6, 'idle', 'tense', { leftArm: leads, rightArm: bodyHand(-0.2, 0.86, 0.02) });
  pose('billy', BEAT.watch2[0], 'idle', 'tense', reading);
  pose('billy', BEAT.watch2[1], 'idle', 'serious', holding, { head: 20 });
  // Dialog dengan Cole lintas jarak, isyarat tiga jari dibalas dekat lensa, moncong kuda menyingkirkan tangan.
  pose('billy', 27.8, 'idle', 'serious', holding, { head: 14 });
  pose('billy', 32.2, 'idle', 'serious', { leftArm: leads, rightArm: bodyHand(-0.16, 1.45, 0.22) }, { head: 14 });
  pose('billy', 33.1, 'idle', 'surprise', { leftArm: leads, rightArm: bodyHand(-0.26, 1.08, 0.14) }, { head: -30 });
  // Apel untuk kuda belang: "Kau dapat separuh."
  at('billy', 33.4, MARK.billy);
  b.move('billy', 33.9, MARK.billy.x, MARK.billy.z, 117);
  pose('billy', 34.0, 'idle', 'neutral', { leftArm: leads, rightArm: bodyHand(-0.16, 1.05, 0.12) }, { head: -22, prop: 'apple' });
  pose('billy', 35.0, 'feed', 'smirk', { leftArm: leads }, { head: -24, prop: 'apple' });
  pose('billy', 38.1, 'feed', 'surprise', { leftArm: leads }, { head: -24 });
  pose('billy', 39.0, 'idle', 'neutral', { leftArm: leads, rightArm: bodyHand(-0.12, 1.1, 0.32) }, { head: -20, pitch: -12 });
  pose('billy', 41.4, 'idle', 'neutral', holding, { head: -10 });
  at('billy', 43.2, { ...MARK.billy, h: 117 });
  at('billy', 44.2, MARK.billy);
  pose('billy', BEAT.watchGlint[0], 'idle', 'tense', reading);
  pose('billy', 56.0, 'idle', 'tense', holding, { pitch: -26, head: 8 });
  pose('billy', 58.6, 'idle', 'tense', holding, { head: 12 });
  pose('billy', BEAT.watch3[0], 'idle', 'tense', { leftArm: leads, rightArm: bodyHand(-0.07, 1.16, 0.32), head: { pitch: -18, roll: 6 } });
  pose('billy', BEAT.shot, 'shockBack', 'shock', {}, { head: 30 });
  pose('billy', 89.2, 'idle', 'fear', { leftArm: leads, rightArm: bodyHand(0.04, 1.2, 0.14) }, { head: 34 });
  pose('billy', 90.2, 'idle', 'fear', {}, { head: 40 });
  b.line('billy', 28.0, "Three hundred for me. Bank wants it by month's end.");
  b.line('billy', 35.2, "You're getting half. That's the deal.");
  b.line('billy', 41.7, '...Fair enough.');
  // Kuda belang lepas: Billy menerjang tali, gagal.
  at('billy', 93.0, MARK.billy);
  b.move('billy', 94.4, 69.9, -133.3, 40);
  pose('billy', 94.4, 'idle', 'fear', { rightArm: bodyHand(-0.2, 1.2, 0.55) }, { head: 0 });
  b.line('billy', 94.9, 'No... Nobody was supposed to get hurt.');
  // Naik kuda (di luar gambar, saat shot Murphy jatuh), kabur ke barat, berbalik oleh bunyi kain robek.
  b.move('billy', 97.8, 67.75, -133.65, 30);
  pose('billy', 97.0, 'idle', 'fear', {});
  b.mount('billy', 'bay', 98.4, 'standing');
  b.ride('bay', 101.4, 60.5, -133.4, 3.7);
  pose('billy', 104.0, 'idle', 'tense', {});
  pose('billy', 105.6, 'idle', 'fear', {}, { head: 62 });
  b.ride('bay', 106.2, 75.0, -136.3, 4.0);
  b.dismount('billy', 'bay', 110.9, 'front_slide', true);

  // ── Cole: berjalan ke ujung selatan dek, menoleh, tiga jari, menunggu, mengetuk ──
  at('cole', 21.0, MARK.cole);
  at('cole', 24.4, MARK.coleTurn);
  pose('cole', 24.4, 'idle', 'serious', {}, { head: -6 });
  b.line('cole', 24.6, 'Soon as the money’s out, bring the horses over.');
  pose('cole', 31.6, 'idle', 'serious', { rightArm: bodyHand(-0.2, 1.62, 0.18) });
  pose('cole', 33.0, 'idle', 'serious', {});
  at('cole', 33.4, MARK.coleTurn);
  at('cole', 38.6, MARK.coleDeck);
  pose('cole', 39.0, 'fold', 'serious', {});
  at('cole', 73.6, MARK.coleDeck);
  at('cole', 75.7, MARK.coleDoor);
  pose('cole', 75.7, 'idle', 'serious', {});
  const knock = (x: number) => ({ rightArm: worldHand(x, 2.42, -123.3), head: { pitch: 18 } });
  pose('cole', BEAT.knock[0] - 0.12, 'idle', 'serious', knock(83.5));
  pose('cole', BEAT.knock[0], 'idle', 'serious', knock(83.62));
  pose('cole', BEAT.knock[1] - 0.1, 'idle', 'serious', knock(83.5));
  pose('cole', BEAT.knock[1], 'idle', 'serious', knock(83.62));
  pose('cole', BEAT.knock[2] - 0.12, 'idle', 'serious', knock(83.5));
  pose('cole', BEAT.knock[2], 'idle', 'serious', knock(83.62));
  pose('cole', 77.4, 'idle', 'tense', { head: { pitch: 22 } });
  // Letusan: membeku di pintu, lalu lari ke ujung selatan membawa dua kantong dan menangkap kuda belang.
  pose('cole', BEAT.shot, 'shockBack', 'shock', {});
  pose('cole', 89.4, 'hold', 'fear', {});
  at('cole', 89.6, MARK.coleDoor);
  b.move('cole', 91.2, 80.0, -121.5, -130);
  b.move('cole', 93.4, 74.45, -118.85, -110);
  b.mount('cole', 'paint', 93.8, 'standing');
  b.ride('paint', 89.6, 73.6, -118.6, 5.6);
  b.ride('paint', 96.0, 58.0, -100.0, 7.2);

  // ── Murphy: membawa kotak makan ke tepi dek, menyapa, terpeleset, tertahan peti, membaca ukiran ──
  const carry = { rightArm: bodyHand(-0.21, 0.74, 0.08) };
  pose('murphy', 0, 'idle', 'neutral', carry);
  at('murphy', 45.6, MARK.murphyStart, D);
  at('murphy', 50.2, MARK.murphy, D);
  pose('murphy', 50.2, 'idle', 'neutral', carry);
  pose('murphy', BEAT.pailDown - 0.6, 'idle', 'neutral', { rightArm: worldHand(MARK.pail.x + 0.02, D + 0.14, MARK.pail.z) }, { pitch: -30 });
  pose('murphy', BEAT.pailDown + 0.6, 'idle', 'smile', {}, { head: -4 });
  pose('murphy', BEAT.greet[0] - 0.5, 'idle', 'smile', { rightArm: worldHand(MARK.pail.x + 0.02, D + 0.14, MARK.pail.z) }, { pitch: -30 });
  pose('murphy', BEAT.greet[0], 'idle', 'smile', { rightArm: bodyHand(-0.24, 1.62, 0.26) });
  pose('murphy', BEAT.greet[1], 'idle', 'neutral', { rightArm: bodyHand(-0.2, 1.1, 0.3) });
  pose('murphy', BEAT.pailEdge - 0.4, 'idle', 'neutral', { rightArm: worldHand(MARK.pail.x + 0.02, D + 0.14, MARK.pail.z) }, { pitch: -32 });
  pose('murphy', BEAT.pailEdge + 0.5, 'idle', 'neutral', {}, { head: 30 });
  pose('murphy', 60.0, 'idle', 'neutral', {}, { head: 0 });
  pose('murphy', BEAT.shot + 0.1, 'idle', 'shock', {}, { head: 60 });
  pose('murphy', 90.0, 'idle', 'fear', {}, { head: 40 });
  at('murphy', 99.0, MARK.murphy, D);
  b.ragdoll('murphy', BEAT.fall, [-2.4, 0.9, 0.35], true, 18.4);
  pose('murphy', 101.0, 'idle', 'fear', {});
  pose('murphy', 112.0, 'idle', 'tense', {});
  // Sesudah jahitan robek: duduk di tepi dek di samping Billy, mengeluarkan jam dari kerah.
  at('murphy', 122.2, { x: 76.3, z: -136.4, h: -90 });
  at('murphy', 123.4, { x: 77.0, z: -136.3, h: -90 });
  pose('murphy', 123.6, 'idle', 'tense', {}, { seat: D });
  pose('murphy', BEAT.watchOut, 'idle', 'tense', { rightArm: bodyHand(-0.03, 1.38, 0.12) }, { seat: D });
  pose('murphy', BEAT.watchOut + 0.8, 'idle', 'reading', { rightArm: bodyHand(-0.05, 0.98, 0.3), head: { pitch: -28 } }, { seat: D });
  pose('murphy', BEAT.watchBack, 'idle', 'tense', { rightArm: bodyHand(-0.26, 0.98, 0.3) }, { seat: D, head: -40 });
  pose('murphy', BEAT.watchBack + 0.9, 'idle', 'sad', {}, { seat: D, head: -20 });
  pose('murphy', 136.0, 'idle', 'sad', {}, { seat: D, pitch: -20 });
  pose('murphy', 138.4, 'doze', 'faint', {}, { seat: D, pitch: -34, head: 14 });

  // ── Billy turun, berlutut di sisi Murphy, mengangkat peti, terduduk di tepi dek, ditangkap ──
  const BILLY_SEAT = { x: 77.0, z: -137.0, h: -90 };
  b.move('billy', 112.4, 74.6, -135.8, 60);
  b.move('billy', 113.6, 75.95, -137.25, 70);
  pose('billy', 113.6, 'squat', 'fear', {});
  pose('billy', BEAT.watchSlide, 'squat', 'tense', { rightArm: worldHand(76.05, 0.32, -136.62) });
  at('billy', 117.9, { x: 75.95, z: -137.25, h: 70 });
  at('billy', 118.4, { x: 76.75, z: -137.6, h: 90 });
  pose('billy', BEAT.lift[0], 'idle', 'tense', { leftArm: worldHand(77.36, 0.64, -137.28), rightArm: worldHand(77.36, 0.64, -137.74) }, { pitch: -26 });
  pose('billy', BEAT.lift[1] - 0.3, 'idle', 'tense', { leftArm: worldHand(77.38, 0.98, -137.28), rightArm: worldHand(77.38, 0.98, -137.74) }, { pitch: -14 });
  at('billy', 121.0, { x: 76.75, z: -137.6, h: 90 });
  at('billy', 122.2, BILLY_SEAT);
  pose('billy', 122.4, 'idle', 'sad', {}, { seat: D, head: -40 });
  pose('billy', BEAT.watchBack, 'idle', 'sad', { rightArm: bodyHand(-0.1, 0.98, 0.32) }, { seat: D, head: -44 });
  pose('billy', BEAT.watchClosed, 'idle', 'sad', { rightArm: bodyHand(-0.02, 1.0, 0.28), head: { pitch: -24 } }, { seat: D });
  pose('billy', BEAT.watchClosed + 0.8, 'idle', 'sad', { rightArm: bodyHand(0.07, 1.06, 0.14) }, { seat: D });
  pose('billy', 130.5, 'idle', 'tense', {}, { seat: D, head: -30 });
  // Tangan terulur ke seragam yang datang di tepi dek; pergelangannya ditangkap.
  pose('billy', 133.4, 'idle', 'surprise', { rightArm: worldHand(77.5, 1.06, -136.95) }, { seat: D, head: -100 });
  pose('billy', BEAT.grab, 'idle', 'fear', { rightArm: worldHand(77.58, 1.18, -136.95) }, { seat: D, head: -100 });
  at('billy', 138.6, BILLY_SEAT);
  at('billy', 139.2, { x: 76.85, z: -137.05, h: 160 });
  pose('billy', 139.2, 'idle', 'fear', {}, { head: -20 });
  pose('billy', 141.5, 'idle', 'sad', {}, { head: -10, pitch: -10 });

  // ── Pekerja ──
  at('ellis', 5.6, { x: 82.4, z: -128.0, h: -95 }, D);
  at('ellis', 8.8, { x: 78.6, z: -129.3, h: -100 }, D);
  at('ellis', 11.6, { x: 79.3, z: -126.4, h: 170 }, D);
  pose('ellis', 11.6, 'fold', 'neutral', {});
  at('ellis', 52.8, { x: 79.3, z: -126.4, h: 0 }, D);
  pose('ellis', 53.1, 'hold', 'neutral', {});
  at('ellis', 58.9, { x: 79.0, z: -137.6, h: -100 }, D);
  pose('ellis', BEAT.crateDown - 0.3, 'idle', 'neutral', { leftArm: worldHand(78.45, D + 0.3, -137.26), rightArm: worldHand(78.45, D + 0.3, -137.74) }, { pitch: -30 });
  pose('ellis', BEAT.crateDown + 0.5, 'idle', 'neutral', {});
  at('ellis', 61.0, { x: 79.0, z: -137.6, h: 80 }, D);
  at('ellis', 66.0, { x: 81.6, z: -133.0, h: 120 }, D);
  pose('ellis', BEAT.shot + 0.15, 'shockBack', 'shock', {});
  pose('ellis', 90.0, 'idle', 'fear', {}, { head: 40 });

  pose('lee', 0, 'fold', 'neutral', {});
  pose('lee', BEAT.shot + 0.2, 'shockBack', 'shock', {});
  pose('lee', 90.0, 'idle', 'fear', {}, { head: -20 });
  at('lee', 131.6, { x: 81.0, z: -125.3, h: -10 }, D);
  at('lee', 133.9, { x: 78.3, z: -136.0, h: -110 }, D);
  pose('lee', 134.2, 'squat', 'tense', {});
  pose('lee', 139.0, 'idle', 'angry', { leftArm: worldHand(77.05, 1.28, -136.85), rightArm: worldHand(77.08, 1.2, -136.9) });

  pose('don', 0, 'idle', 'neutral', {});
  pose('don', BEAT.shot + 0.1, 'shockBack', 'shock', {});
  pose('don', 90.0, 'idle', 'fear', {}, { head: 20 });
  at('don', 98.4, { x: 81.3, z: -131.2, h: -10 }, D);
  b.move('don', BEAT.bump, 79.05, -137.2, -15, D);
  b.move('don', 101.2, 79.6, -138.7, -60, D);
  pose('don', 101.2, 'idle', 'shock', {}, { head: -60 });
  at('don', 132.0, { x: 79.6, z: -138.7, h: -60 }, D);
  at('don', 133.8, { x: 78.25, z: -137.9, h: -100 }, D);
  pose('don', 134.1, 'squat', 'tense', {});
  pose('don', 139.0, 'idle', 'angry', { rightArm: worldHand(77.0, 1.28, -137.3), leftArm: worldHand(76.95, 1.18, -137.25) });

  // ── Interior gerbong: Thomas menghitung, Jack membetulkan kerah, kancing lepas ──
  const bag = (i: number) => car(-0.805, -0.25 + i * 0.3);
  const count = (i: number) => {
    const [x, z] = bag(i);
    return { rightArm: worldHand(x - 0.02, 2.66, z), leftArm: worldHand(x + 0.1, 2.5, z - 0.12), head: { pitch: -34 } };
  };
  for (let i = 0; i < 6; i++) pose('thomas', 61.0 + i * 0.75, 'idle', 'serious', count(i));
  const [bx, bz] = car(-1.33, 0.6);
  pose('thomas', 65.6, 'idle', 'serious', { rightArm: worldHand(bx - 0.06, 2.88, bz + 0.25), head: { lookAt: [bx, 2.9, bz] } });
  pose('thomas', 67.4, 'idle', 'serious', { head: { lookAt: [bx, 2.9, bz] } });
  const [kx, kz] = car(0.05, 1.05); // Jack menyelip di sisi Thomas (dari utara)
  at('jack', 66.8, { x: jx, z: jz, h: -160 }, CAR.floor);
  at('jack', 68.6, { x: kx, z: kz, h: heading({ x: kx, z: kz }, { x: tx, z: tz }) }, CAR.floor);
  pose('thomas', 68.8, 'idle', 'smile', { head: { lookAt: [kx, 3.05, kz] } });
  const neck = { x: tx - 0.08, y: 2.98, z: tz - 0.1 };
  pose('jack', 69.2, 'idle', 'smile', { leftArm: worldHand(neck.x + 0.04, neck.y, neck.z - 0.07), rightArm: worldHand(neck.x - 0.05, neck.y, neck.z + 0.05), head: { lookAt: [neck.x, neck.y, neck.z] } });
  pose('jack', 70.6, 'idle', 'smile', { leftArm: worldHand(neck.x + 0.05, neck.y + 0.03, neck.z - 0.06), rightArm: worldHand(neck.x - 0.04, neck.y - 0.02, neck.z + 0.06), head: { lookAt: [neck.x, neck.y, neck.z] } });
  pose('jack', 71.9, 'idle', 'surprise', { head: { lookAt: [tx, 3.05, tz] } });
  pose('thomas', 71.9, 'idle', 'surprise', { head: { lookAt: [kx, 3.05, kz] } });
  pose('thomas', 72.9, 'idle', 'smile', { rightArm: worldHand(tx + 0.12, 2.58, tz + 0.05), head: { lookAt: [kx, 3.05, kz] } });
  pose('thomas', 73.9, 'idle', 'neutral', { rightArm: bodyHand(-0.15, 1.0, 0.08) });
  pose('jack', 73.9, 'idle', 'neutral', {});
  // Ketukan: Jack keluar bingkai ke arah pintu, Thomas menoleh ke cahaya.
  const [dx, dz] = car(0.95, 0.2);
  at('jack', 76.2, { x: kx, z: kz, h: 0 }, CAR.floor);
  at('jack', 77.1, { x: dx, z: dz, h: -90 }, CAR.floor);
  pose('thomas', BEAT.knock[0], 'idle', 'tense', { head: { lookAt: [83.7, 2.6, -123.8] } });
  b.move('thomas', 77.6, tx, tz, 90, CAR.floor);
  b.move('thomas', 78.4, tx + 0.28, tz - 0.08, -80, CAR.floor);
  pose('thomas', 78.4, 'idle', 'fear', { head: { lookAt: [83.7, 2.4, -123.8] } });
  // Jack (tak terlihat) dipindah ke parkir, lalu muncul di dek dan berlari ke tepi tempat Billy duduk.
  at('jack', 99.92, { x: dx, z: dz, h: -90 }, CAR.floor);
  at('jack', 100.0, PARK_J);
  at('jack', 130.92, PARK_J);
  at('jack', 131.0, { x: 80.3, z: -123.6, h: -10 }, D);
  at('jack', 133.6, { x: 77.68, z: -136.85, h: -95 }, D);
  pose('jack', 133.6, 'idle', 'angry', {});
  pose('jack', BEAT.grab - 0.3, 'idle', 'angry', { rightArm: worldHand(77.58, 1.18, -136.95) }, { pitch: -30 });
  b.line('jack', 135.7, 'This is him. He killed Thomas.');
  pose('jack', 138.6, 'idle', 'angry', {}, { pitch: -20 });

  // ── Kuda ──
  b.horseDo('bay', BEAT.shot + 0.2, 'rear');
  b.horseDo('spare', BEAT.shot + 0.35, 'rear');

  // ── Suara ──
  b.ambience(0, DURATION, '/audio/sfx/wind_tall_grass.mp3', 0.32, 1.5, 3);
  b.sfx(33.5, 'snort', 0.7, 'paint');
  b.sfx(38.15, 'snort', 0.55, 'paint');
  b.sfx(BEAT.whistle, 'trainWhistle', 0.95);
  for (const t of BEAT.knock) b.sfx(t, 'tap', 0.85, 'cole');
  b.sfx(BEAT.doorOpen, 'barnDoor', 0.55);
  b.sfx(BEAT.shot, 'gunshot', 0.62);
  b.sfx(BEAT.shot + 0.3, 'horseWhinny', 0.85, 'bay');
  b.sfx(BEAT.fall, 'impact', 0.6, 'murphy');
  b.sfx(BEAT.pailHit, 'click', 0.9, 'murphy');
  b.sfx(BEAT.cuffs, 'click', 1.0, 'billy');

  photograph(b);
  return b.build(DURATION, {
    aspect: '2.39:1',
    summary: 'Copper Valley · Kamis, 15 September 1887, 10.40. Dek muat Silver Cut.',
    workEye: [70.5, 3.2, -129.5],
    workTarget: [81.5, 1.6, -126],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 17 shot. Alasan per shot: Rencana-Scene-01.md bagian 4.
// ─────────────────────────────────────────────────────────────────────────────
function photograph(b: SceneBuilder) {
  const shot = (t: number, s: ShotSpec) => b.shot(t, s);
  const WATCH = 'world:Billy · pocket watch';
  // 1 · Besi bergetar — satu take steadicam: tepi selatan dek (peti di kanan, rel di kanan) → belok bersama
  //     pekerja yang melintas → lewat sisi papan → turun ke lapangan, kepala kuda belang, Billy di sela dua leher.
  shot(0, {
    label: '01 · Besi bergetar', focal: 24, aperture: 11,
    focalKeys: [[0, 24], [9, 28], [16, 40]],
    keys: [
      { at: 0, mode: 'point', eye: [78.95, D + 0.85, -119.5], target: [79.5, D + 0.7, -128], curve: 'sineOut' },
      { at: 5.0, mode: 'point', eye: [78.95, D + 1.05, -124.8], target: [79.1, D + 0.9, -131.5], curve: 'smoothPath' },
      { at: 8.0, mode: 'point', eye: [78.5, D + 1.15, -128.3], target: [72.0, 1.35, -131.6], curve: 'smoothPath' },
      { at: 10.8, mode: 'point', eye: [77.5, D + 1.1, -132.3], target: [69.0, 1.4, -134.0], curve: 'smoothPath' },
      { at: 13.4, mode: 'look', actor: 'billy', bone: 'head', eye: [74.6, 1.48, -134.35], curve: 'smoothPath' },
      { at: 16.0, mode: 'look', actor: 'billy', bone: 'head', eye: [73.45, 1.3, -134.4], curve: 'sineInOut' },
    ],
  });
  // 2 · Jarum menit belum bergeser — insert dari atas bahu kanan Billy, jam memenuhi tengah bingkai.
  shot(16.0, {
    label: '02 · Belum sepuluh empat puluh satu', focal: 85, aperture: 2.8,
    keys: [
      { at: 16.0, mode: 'look', actor: WATCH, bone: 'part:', eye: [67.43, 1.72, -134.47], curve: 'sineOut' },
      { at: 21.0, mode: 'look', actor: WATCH, bone: 'part:', eye: [67.47, 1.69, -134.47], curve: 'sineInOut' },
    ],
  });
  // 3 · Jalur kosong — kamera di bahu kanan Billy (sisi kuda): bahu dan tangannya di depan lensa, Cole menjauh
  //     dan menoleh di ujung jalur. Fokus dalam; tiga jari Billy terangkat dekat lensa.
  shot(21.0, {
    label: '03 · Jalur kosong', focal: 35, aperture: 11,
    keys: [
      { at: 21.0, mode: 'look', actor: 'cole', bone: 'chest', eye: [67.18, 1.3, -134.45], curve: 'sineOut' },
      { at: 33.0, mode: 'look', actor: 'cole', bone: 'chest', eye: [67.22, 1.32, -134.4], curve: 'sineInOut' },
    ],
  });
  // 4 · Separuh — two-shot Billy dan kuda belang dari selatan, turun ke telapak tangan yang basah.
  shot(33.0, {
    label: '04 · Separuh', focal: 42, aperture: 5.6,
    focalKeys: [[33, 42], [44, 52]],
    keys: [
      { at: 33.0, mode: 'point', eye: [69.7, 1.55, -132.7], target: [68.5, 1.42, -135.05], curve: 'sineOut' },
      { at: 38.4, mode: 'point', eye: [69.6, 1.5, -132.85], target: [68.35, 1.2, -135.0], curve: 'sineInOut' },
      { at: 41.2, mode: 'point', eye: [69.55, 1.5, -132.9], target: [68.3, 1.42, -134.95], curve: 'sineInOut' },
    ],
  });
  // 5 · Peluit — wide dari lapangan barat; rangkaian lewat di belakang papan, gerbong uang berhenti di seberang peti.
  shot(44.0, {
    label: '05 · Peluit', focal: 32, aperture: 11,
    keys: [
      { at: 44.0, mode: 'point', eye: [62.0, 2.3, -126.2], target: [84.0, 2.2, -129.0], curve: 'sineOut' },
      { at: 50.0, mode: 'point', eye: [62.6, 2.3, -126.8], target: [83.0, 2.0, -127.5], curve: 'sineInOut' },
      { at: 53.0, mode: 'point', eye: [62.8, 2.25, -127.0], target: [81.0, 1.6, -129.5], curve: 'sineInOut' },
    ],
  });
  // 6 · Dari sisi Murphy — bahu Murphy di tepi kanan, Billy dan kuda di sepertiga kiri. Dipakai ulang di shot 11.
  const witness = (t0: number, t1: number, label: string) => shot(t0, {
    label, focal: 60, aperture: 8,
    keys: [
      { at: t0, mode: 'point', eye: [79.16, D + 1.78, -137.41], target: [68.1, 1.45, -132.72], curve: 'sineOut' },
      { at: t1, mode: 'point', eye: [79.19, D + 1.78, -137.44], target: [68.1, 1.45, -132.72], curve: 'sineInOut' },
    ],
  });
  witness(53.0, 61.0, '06 · Dari sisi Murphy');
  // 7 · Enam kantong — interior, satu take dari dekat brankas: tangan Thomas di kantong → papan tugas → two-shot
  //     dengan Jack yang menyelip dari utara.
  shot(61.0, {
    label: '07 · Enam kantong', focal: 30, aperture: 4,
    keys: [
      { at: 61.0, mode: 'point', eye: [84.95, 2.95, -123.15], target: [86.0, 2.5, -124.0], curve: 'sineOut' },
      { at: 64.6, mode: 'point', eye: [84.9, 2.95, -123.15], target: [86.0, 2.5, -124.75], curve: 'sineInOut' },
      { at: 66.4, mode: 'point', eye: [84.85, 2.98, -123.1], target: [86.52, 2.88, -124.4], curve: 'sineInOut' },
      { at: 69.0, mode: 'point', eye: [84.6, 3.0, -122.95], target: [85.38, 2.98, -124.53], curve: 'sineInOut' },
      { at: 76.0, mode: 'point', eye: [84.65, 3.0, -123.05], target: [85.4, 2.98, -124.5], curve: 'sineInOut' },
    ],
  });
  // 8 · Dua ketukan, satu lagi — MCU Thomas; bahu Jack lewat keluar bingkai, cahaya pintu menyapu wajahnya.
  shot(76.0, {
    label: '08 · Dua ketukan, satu lagi', focal: 70, aperture: 2.8,
    keys: [
      { at: 76.0, mode: 'look', actor: 'thomas', bone: 'head', eye: [84.92, 3.0, -124.95], curve: 'sineOut' },
      { at: 82.0, mode: 'look', actor: 'thomas', bone: 'head', eye: [84.96, 3.0, -124.92], curve: 'sineInOut' },
    ],
  });
  // 9 · Kilau di mata kuda — MCU Billy dari depan-kiri, di sisi kuda belang.
  shot(82.0, {
    label: '09 · Kilau di mata kuda', focal: 60, aperture: 4,
    keys: [
      { at: 82.0, mode: 'look', actor: 'billy', bone: 'head', eye: [69.1, 1.55, -134.0], curve: 'sineOut' },
      { at: 86.0, mode: 'look', actor: 'billy', bone: 'head', eye: [69.0, 1.53, -134.05], curve: 'sineInOut' },
    ],
  });
  // 10 · И N — insert makro dari sudut pandang Billy: tutup terbuka, ukiran terbaca.
  shot(86.0, {
    label: '10 · И N', focal: 100, aperture: 4,
    keys: [
      { at: 86.0, mode: 'look', actor: WATCH, bone: 'part:', eye: [67.62, 1.43, -134.47], curve: 'sineOut' },
      { at: 88.0, mode: 'look', actor: WATCH, bone: 'part:', eye: [67.63, 1.42, -134.46], curve: 'sineInOut' },
    ],
  });
  // 11 · Letusan — bingkai yang sama dengan shot 6. Saksi tidak berkedip.
  witness(88.0, 93.0, '11 · Letusan');
  // 12 · Tali yang lepas — handheld mengikuti Billy menerjang tali kuda belang.
  shot(93.0, {
    label: '12 · Tali yang lepas', focal: 28, aperture: 5.6, shake: 0.35, shakeFreq: 2.4,
    keys: [
      { at: 93.0, mode: 'follow', actor: 'billy', offset: [-1.3, 1.5, 1.7], bone: 'head', curve: 'sineOut' },
      { at: 98.0, mode: 'follow', actor: 'billy', offset: [-1.5, 1.45, 1.5], bone: 'head', curve: 'sineInOut' },
    ],
  });
  // 13 · Peti — setinggi papan dek di ujung utara: senggolan, terpeleset, kotak menghantam batu.
  shot(98.0, {
    label: '13 · Peti', focal: 35, aperture: 8, jolts: [[BEAT.fall, 0.1, 12]],
    keys: [
      { at: 98.0, mode: 'point', eye: [76.15, 0.66, -139.55], target: [77.6, 0.7, -136.6], curve: 'sineOut' },
      { at: 104.0, mode: 'point', eye: [76.05, 0.6, -139.4], target: [77.0, 0.4, -136.5], curve: 'sineInOut' },
    ],
  });
  // 14 · Jalan keluar — ikut di kuda dari belakang bahu Billy, berputar bersama kuda tanpa putus.
  shot(104.0, {
    label: '14 · Jalan keluar', focal: 28, aperture: 8, shake: 0.12, shakeFreq: 3.2,
    keys: [
      { at: 104.0, mode: 'follow', actor: 'billy', offset: [1.7, 0.55, -0.7], bone: 'head', curve: 'sineOut' },
      { at: 105.8, mode: 'follow', actor: 'billy', offset: [1.6, 0.5, -0.8], bone: 'head', curve: 'sineInOut' },
      { at: 107.6, mode: 'follow', actor: 'billy', offset: [0.2, 0.55, -1.9], bone: 'head', curve: 'smoothPath' },
      { at: 109.6, mode: 'follow', actor: 'billy', offset: [-1.7, 0.5, -0.8], bone: 'head', curve: 'smoothPath' },
      { at: 112.0, mode: 'point', eye: [73.2, 1.55, -137.3], target: [75.6, 0.9, -136.6], curve: 'sineInOut' },
      { at: 116.0, mode: 'point', eye: [74.7, 1.3, -138.7], target: [76.3, 0.45, -136.8], curve: 'sineInOut' },
    ],
  });
  // 15 · Jam di kerah — rendah setinggi bahu Murphy yang tergeletak, lalu melengkung ke depan keduanya
  //      yang duduk di tepi dek: Murphy membaca ukiran, Billy di tepi bingkai.
  shot(116.0, {
    label: '15 · Jam di kerah', focal: 35, aperture: 5.6,
    keys: [
      { at: 116.0, mode: 'look', actor: 'murphy', bone: 'chest', eye: [75.55, 0.55, -135.3], curve: 'sineOut' },
      { at: 121.5, mode: 'look', actor: 'murphy', bone: 'chest', eye: [75.6, 0.75, -135.75], curve: 'smoothPath' },
      { at: 124.8, mode: 'look', actor: 'murphy', bone: 'head', eye: [76.12, 1.08, -137.45], curve: 'smoothPath' },
      { at: 132.0, mode: 'look', actor: 'murphy', bone: 'head', eye: [76.1, 1.07, -137.5], curve: 'sineInOut' },
    ],
  });
  // 16 · Tangan berseragam — dari tanah di samping Billy: sepatu berlari di dek, seragam terpotong di dada.
  shot(132.0, {
    label: '16 · Tangan berseragam', focal: 35, aperture: 5.6,
    keys: [
      { at: 132.0, mode: 'point', eye: [76.4, 0.6, -137.55], target: [78.4, 0.85, -131.0], curve: 'sineOut' },
      { at: 134.0, mode: 'point', eye: [76.38, 0.6, -137.6], target: [77.66, 1.38, -136.85], curve: 'sineInOut' },
      { at: 140.0, mode: 'point', eye: [76.35, 0.6, -137.62], target: [77.6, 1.42, -136.9], curve: 'sineInOut' },
    ],
  });
  // 17 · Mata Murphy — dari belakang bahu kiri Billy, rack focus ke Murphy yang sudah terpejam.
  shot(140.0, {
    label: '17 · Mata Murphy', focal: 60, aperture: 2.8,
    focusKeys: [[140, 0.9], [141.6, 1.25]],
    keys: [
      { at: 140.0, mode: 'look', actor: 'murphy', bone: 'head', eye: [76.4, 1.55, -137.55], curve: 'sineOut' },
      { at: 145.0, mode: 'look', actor: 'murphy', bone: 'head', eye: [76.42, 1.52, -137.5], curve: 'sineInOut' },
    ],
  });
}
