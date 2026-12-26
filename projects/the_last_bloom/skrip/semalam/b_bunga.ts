/** Semalam · 2. Botol yang sama, kosong. Satu tetes terakhir, anak yang demam, dan ayah yang pulang membawa koinnya lagi. */
import * as T from 'three';
import { ROOM } from 'rigmo/assets/farmhouse';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { spoon } from 'rigmo/assets/homeProps';
import { toon } from 'rigmo/assets/toy';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { kneel, lie, sit } from 'rigmo/sim/acting/postures';
import { path } from 'rigmo/sim/acting/rail';
import { flicker } from 'rigmo/studio/acting/lamps';
import { inShot } from './gudang';
import { bed, browOf, cover, draught, EMPTY, fall, FLOWER, gust, LAND, leafAt, MATTRESS, mouthOf, onQuilt, roomDoor, wilt } from './kamar';
import { palmCoin } from './koin';
import { bunga, captain, cue, guard, jack, kamar, lamps, leave, on, prop, ramp, recruit, ROOM_AT, say, sergeant, show, stage, v, wife, world } from './panggung';

const TAPS = [5, 12], DRIP = 24, FEED = 32, SIP = 58, COUGH = [82, 96], LATCH = 112, OPEN = LATCH + 5, SHUT = OPEN + 24, FACE = SHUT + 18, PALM = FACE + 24, ASK = PALM + 26, NO = ASK + 46, CALL = NO + 22, KNEEL = CALL + 4, COLD = CALL + 28, TUCK = COLD + 14, WAIT = COLD + 40, SEE = WAIT + 34, RISE = SEE + 22, EXIT = RISE + 22, PETAL = EXIT + 10, LEN = PETAL + 46;
const FLOOR = ROOM_AT[1], k = (x: number, y: number, z: number) => v(...kamar(x, y, z));
/** Tempat duduk istrinya di bangku, hadapnya saat menuang, lalu cekungan sendok dan mulut botol di depan dadanya. */
const HIP = { x: ROOM.stool.x, z: ROOM.stool.z }, CUP = k(0.671, 0.71, -1.651), NECK = CUP.clone().add(v(0, 0.05, 0));
/** Duduk berputar di bangku: pinggulnya diam, kakinya yang berpindah. */
const turned = (yaw: number, back = 0.2) => { const a = (yaw * Math.PI) / 180, p = kamar(HIP.x + Math.sin(a) * back, 0, HIP.z + Math.cos(a) * back); return { x: p[0], z: p[2], yaw, ...sit(wife, { seat: 0.4, back, wide: 0.1 }) }; };

show.shot('bunga', LEN, {
  fstop: 3.6,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 40, via: 'line' }, { f: FEED, mm: 41, via: 'soft' }, { f: SIP, mm: 36, via: 'line' }, { f: SIP + 12, mm: 38, via: 'soft' }, { f: COUGH[0] + 6, mm: 50, via: 'line' }, { f: LATCH - 2, mm: 48, via: 'soft' }, { f: OPEN + 14, mm: 27, via: 'line' }, { f: SHUT + 12, mm: 30, via: 'soft' }, { f: FACE + 6, mm: 42, via: 'line' }, { f: PALM - 2, mm: 46, via: 'line' }, { f: PALM + 13, mm: 52, via: 'soft' }, { f: ASK - 8, mm: 54, via: 'line' }, { f: ASK + 8, mm: 46, via: 'soft' }, { f: NO - 6, mm: 50, via: 'line' }, { f: NO + 7, mm: 42, via: 'soft' }, { f: CALL + 4, mm: 42, via: 'soft' }, { f: CALL + 24, mm: 31, via: 'line' }, { f: COLD + 9, mm: 52, via: 'soft' }, { f: TUCK + 6, mm: 30, via: 'soft' }, { f: WAIT - 6, mm: 23, via: 'line' }, { f: SEE + 8, mm: 24, via: 'soft' }, { f: EXIT - 2, mm: 32, via: 'line' }, { f: PETAL + 6, mm: 34, via: 'soft' }, { f: LEN - 6, mm: 44, via: 'soft' }, { f: LEN, mm: 45 }],
}, (f) => {
  leave(f(-0.5), captain, sergeant, recruit, guard);
  jack.gaze(f(-0.5), null, 0, 0.1).pose(f(-0.5), { ...flat, x: kamar(-1.42, 0, 0)[0], y: FLOOR, z: kamar(0, 0, -3.5)[2], yaw: 0, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut');

  /* ── Bunga: berbaring, demam, napasnya pendek ── */
  const pillow = bed(0.04, 0, -0.12);
  bunga.pose(f(-0.5), { x: pillow.x, z: pillow.z, yaw: 0, ...lie(bunga, { on: FLOOR + MATTRESS, rise: 10 }) }, 1, 'cut').look(f(-0.5), 'sedih.1', 1, { blush: 1, sweat: 0.5, eyeOpen: 0.7 }, 'cut').gaze(f(-0.5), head(wife), 0.3, 0.1);
  bunga.pin('L', f(-1), f(LEN) + 1, onQuilt(0.17, -0.12), { in: 0, out: 0 }).hand(f(-0.5), 'A', 'santai', 1, { roll: 30 }, 'cut');
  bunga.layer('bend', f(-1), f(LEN) + 1, (t) => 1.1 * Math.sin((t + f(-1)) * 0.27), { in: 0, out: 0 });

  /* ── Istri: satu tetes terakhir ── */
  wife.pose(f(-0.5), { ...flat, ...turned(-112), y: FLOOR, bend: 14, hp: -10, le: 12.5, re: 2.5, A: [-0.06, -0.3, 0.52] }, 1, 'cut').look(f(-0.5), 'sedih.1', 1, {}, 'cut').gaze(f(-0.5), () => NECK, 0.6, 0.1);
  /** Dua ketukan pendek di pangkal botol: botolnya tersentak turun. */
  const jerk = (t: number) => TAPS.reduce((s, q) => { const a = t - f(q); return s + (a > -4 && a < 6 ? (a < 0 ? 0.016 * (1 - (a / 4 + 1) ** 2) - 0.016 : -0.016 * Math.exp(-a / 1.5) * Math.cos(a * 1.1)) : 0); }, 0);
  /** Cekungan sendok: di bawah botol, lalu melengkung ke bibir Bunga, lalu kembali ke pangkuan. */
  const cup = (t: number) => { const u = ramp(f(FEED), f(SIP - 4), t), b = ramp(f(SIP + 9), f(SIP + 28), t), lips = mouthOf(t).add(v(0.012, 0.014, 0.034)); return CUP.clone().lerp(lips, u).add(v(0, 0.06 * Math.sin(Math.PI * u), 0)).lerp(stage.inSet(wife.part('pelvis', t, [0.12, 0.23, 0.33])), b); };
  const pour = v(-0.139, 0, 0.99), give = v(0.8, 0.3, 0.45), handle = (t: number) => { const c = cup(t), to = pour.clone().lerp(give, ramp(f(FEED), f(SIP - 8), t)).normalize(); return { grip: c.clone().addScaledVector(to, 0.1), z: to.clone().negate() }; };
  wife.pin('L', f(-0.5), f(SIP + 34), (t) => handle(t).grip, { in: 0, out: 10, by: 'pinch' }).hand(f(-0.5), 'L', 'cubit', 1, { roll: 33, flex: 30, dev: -2.5 }, 'cut').wrist(f(FEED), 'L', { roll: 25, flex: 20, dev: 0 }, 18).pose(f(FEED), { le: 0 }, 18, 'soft');
  prop(spoon, (t) => { if (t < f(-0.5) || t > f(SIP + 34)) return null; const h = handle(t), p = t < f(SIP + 24) ? world(h.grip) : wife.part('Ltip', t), y = v(0, 1, 0).addScaledVector(h.z, -h.z.y).normalize(); return { p, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v(0, 0, 0).crossVectors(y, h.z), y, h.z)) }; });
  /** Botol kosong di pangkuannya, ikut pinggulnya. */
  const lap = (t: number) => stage.inSet(wife.part('pelvis', t, [-0.045, 0.165, 0.235]));
  const flask = (t: number) => NECK.clone().add(v(0, 0.078 + jerk(t), 0)).lerp(lap(t), ramp(f(FEED - 3), f(FEED + 20), t));
  wife.pin('R', f(-0.5), f(LEN), flask, { in: 0, out: 0, by: 'pinch' }).hand(f(-0.5), 'R', 'apit', 1, { roll: 12.5, flex: 30, dev: -10 }, 'cut').wrist(f(FEED - 2), 'R', { roll: 18, flex: 30, dev: 0 }, 22).pose(f(FEED), { re: 10 }, 20, 'soft');
  const down = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI)).multiply(new T.Quaternion().setFromAxisAngle(v(0, 1, 0), 2.3)), inHand = (t: number) => wife.held('R', t, 'pinch', [0, -0.078, 0], down);
  prop(() => medicineBottle({ left: 0, open: true }), (t) => (t >= f(-0.5) && t < f(LEN) ? inHand(t) : null));
  prop(() => new T.Mesh(new T.SphereGeometry(1, 16, 12), toon(0xc2682a)), (t) => {
    const a = t - f(DRIP - 11), mouth = inHand(Math.min(t, f(DRIP))).p.add(v(0, -0.006, 0)), s = 0.0046 * Math.min(1, Math.max(0, a / 11)), d = t - f(DRIP);
    if (a < 0 || t > f(SIP + 3)) return null;
    if (d <= 0) return { p: mouth.add(v(0, -s * 0.8, 0)), s: [s, s * (1 + 0.5 * Math.max(0, a / 11)), s] };
    const low = world(cup(t)).add(v(0, -0.003, 0)), y = mouth.y - 0.5 * 9.81 * (d / 24) ** 2 - 0.004;
    return y > low.y ? { p: mouth.setY(y), s: [0.004, 0.0054, 0.004] } : { p: low, s: [0.0095, 0.0024, 0.0095] };
  });
  for (const t of TAPS) cue(f(t), 'botol diketuk', 0.8);
  cue(f(DRIP + 2), 'tetes', 1);
  wife.look(f(DRIP + 1), 'polos.1', 6).gaze(f(DRIP + 1), () => CUP, 0.7, 5).gaze(f(FEED + 3), (t) => mouthOf(t), 0.8, 9).look(f(FEED + 8), 'sedih.1', 10).pose(f(FEED), { ...turned(-104), bend: 28, twist: 8 }, 22, 'soft').look(f(SIP - 8), 'polos.1', 9);
  bunga.gaze(f(FEED + 8), (t) => CUP.clone().lerp(k(0.32, 0.8, -1.5), ramp(f(FEED), f(SIP - 4), t)), 0.2, 8).look(f(SIP - 9), 'telan.1', 7, { eyeOpen: 0.62, lidL: 0.7, lidR: 0.7, mouthOpen: 0.34, mouthRound: 0.7, blush: 1, sweat: 0.5 }).look(f(SIP + 5), 'telan.1', 4, { eyeOpen: 0.5, lidL: 0.8, lidR: 0.8, blush: 1, sweat: 0.5 }).gaze(f(SIP + 8), head(wife), 0.4, 7).look(f(SIP + 14), 'sedih.2', 8, { blush: 1, tear: 0, eyeOpen: 0.75 });

  /* ── Batuk ── */
  COUGH.forEach((q, i) => {
    const t = f(q);
    bunga.look(t - 3, 'sakit.5', 3, { blush: 1.1, teeth: 0.2, grit: 0.2 }).pose(t - 4, { bend: 4 }, 4, 'soft').pose(t, { bend: 19, hp: -16, hr: i ? 6 : -4 }, 2.5, 'snap').pose(t + 6, { bend: 10, hp: 0, hr: 0 }, 11, 'soft').look(t + 7, 'sakit.4', 6, { blush: 1.1, tear: 0.2 });
    cover.knee.to(t - 2, 0.05, 4, 'soft'); cover.knee.to(t + 8, 0, 12, 'soft'); cue(t - 1, 'batuk', i ? 0.8 : 1);
  });
  wife.pin('L', f(COUGH[0] - 2), f(LATCH + 3), (t) => browOf(t).add(v(0.075 + 0.03 * Math.sin((t - f(COUGH[0])) * 0.24), 0.004, 0)), { in: 12, out: 10, by: 'palm' }).hand(f(COUGH[0] - 4), 'L', 'rata', 8, { roll: 66, flex: 14, dev: 0 }).look(f(COUGH[0] + 2), 'takut.1', 6).pose(f(COUGH[0]), { bend: 38, twist: 17, le: 0 }, 14, 'soft').pose(f(COUGH[1] - 8), { bend: 44 }, 12, 'soft');

  /* ── Gerendel pintu. Ia masuk, menutupnya pelan, dan baru berani menoleh sesudah itu ── */
  cue(f(LATCH), 'gerendel', 1); cue(f(LATCH + 4), 'pintu kamar', 0.8); cue(f(SHUT + 13), 'gerendel', 0.7);
  wife.look(f(LATCH + 3), 'sadar.1', 4).gaze(f(LATCH + 2), () => k(-1.5, 1.4, -2.1), 0.9, 6).pose(f(LATCH + 3), { bend: 8, twist: 0 }, 12, 'soft').pose(f(LATCH + 6), { ...turned(-96) }, 20, 'soft').gaze(f(OPEN + 14), head(jack), 0.9, 7).look(f(OPEN + 14), 'polos.1', 7).look(f(SHUT + 10), 'takut.3', 12).hand(f(LATCH + 4), 'L', 'santai', 10, { roll: 46, flex: 30 }).pin('L', f(LATCH + 4), f(LEN), (t) => lap(t).add(v(-0.01, -0.012, 0.075)), { in: 14, out: 0, by: 'palm' }).pose(f(LATCH + 4), { le: 8 }, 14, 'soft');
  bunga.gaze(f(OPEN + 10), head(jack), 0.7, 12);
  roomDoor.to(f(LATCH + 2), -1.5, 18, 'soft'); roomDoor.to(f(SHUT), 0, 14, 'soft');
  draught.to(f(OPEN), 0.8, 12, 'soft'); draught.to(f(SHUT + 12), 0.12, 34, 'soft'); gust.to(f(OPEN), 0.7, 10, 'soft'); gust.to(f(SHUT + 10), 0, 16, 'soft');
  const at0 = (x: number, z: number) => { const p = kamar(x, 0, z); return { x: p[0], z: p[2] }; };
  jack.gaze(f(OPEN - 6), head(bunga), 0.8, 0.1).pose(f(OPEN - 8), at0(-1.42, -1.14), SHUT - OPEN + 6, 'soft').look(f(OPEN + 10), 'takut.3', 6);
  breathe(jack, f(OPEN - 6), f(LEN) - 1, { rate: 32, deep: 0.8 });
  jack.hand(f(-0.5), 'R', 'kepal', 1, {}, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut');
  // Tangan kirinya menjemput tepi daun pintu dan mengantarnya menutup.
  jack.gaze(f(SHUT - 7), (t) => leafAt(t), 0.8, 5).pose(f(SHUT - 7), { yaw: -118, bend: 6 }, 11, 'soft').pin('L', f(SHUT - 6), f(SHUT + 13), (t) => leafAt(t).add(v(0.02, 0, 0.03)), { in: 7, out: 7, by: 'palm' }).hand(f(SHUT - 5), 'L', 'rata', 6, { roll: 0, flex: -16 });
  jack.pose(f(SHUT + 2), { ...at0(-1.3, -1.44), yaw: -178 }, 13, 'soft').gaze(f(SHUT + 10), () => k(-1.25, 0.9, -2.08), 0.8, 8).look(f(SHUT + 8), 'sedih.1', 7).pose(f(SHUT + 10), { bend: 11, hip: 0.95 }, 10, 'soft').hand(f(SHUT + 12), 'L', 'santai', 8);
  // Matanya bertemu mata istrinya. Yang dibawanya cuma koin itu.
  jack.pose(f(FACE), { yaw: -276, bend: 4, hip: 0.96 }, 16, 'soft').gaze(f(FACE - 1), head(wife), 0.7, 8);
  jack.pose(f(PALM - 5), { re: -27 }, 14, 'soft').pin('R', f(PALM - 5), f(CALL + 14), () => PALMED, { in: 14, out: 12, by: 'palm' }).hand(f(PALM), 'R', 'buka', 10, { roll: -79, flex: -5, dev: 5, spread: 3 }).gaze(f(PALM + 5), () => PALMED, 0.6, 7);
  palmCoin(jack, 'R', f(PALM - 5), f(KNEEL + 3)); cue(f(PALM + 6), 'koin digesek', 0.5);
  wife.gaze(f(PALM + 6), () => PALMED, 0.7, 7).look(f(PALM + 14), 'sadar.3', 7);
  say(f(ASK), 'i_jual', { nod: 0.4 });
  wife.gaze(on(f(ASK), 'i_jual', 2) - 2, head(jack), 0.9, 6).look(on(f(ASK), 'i_jual', 3) + 4, 'sedih.2', 8, { tear: 0.35 }).pose(on(f(ASK), 'i_jual', 3), { hr: -5, bend: 12 }, 12, 'soft');
  // Menggeleng, hampir tidak kelihatan.
  jack.gaze(f(ASK + 14), head(wife), 0.8, 7).look(f(NO - 6), 'sedih.1', 7);
  for (const [t, y] of [[2, 9], [8, -9], [14, 6], [19, 0]] as const) jack.pose(f(NO + t - 4), { hy: y }, 6, 'soft');
  jack.hand(f(NO - 2), 'R', 'kepal', 9, { roll: -60, flex: 0 });

  /* ── "Ayah..." ── */
  say(f(CALL), 'b_ayah', { nod: 0.3 }); say(f(COLD), 'b_dingin', { nod: 0.3 });
  bunga.look(f(CALL - 4), 'sedih.2', 6, { blush: 1.1, eyeOpen: 0.8, tear: 0.2, spark: 0.4 }).gaze(f(CALL - 4), head(jack), 0.9, 6).pose(f(CALL - 2), { hr: -6 }, 9, 'soft').tremble(f(COLD - 6), f(TUCK + 16), 0.55, 9).look(f(COLD + 12), 'takut.4', 7, { blush: 1.1, tear: 0, grit: 0.5, sweat: 0.4 });
  const side = kamar(-0.43, 0, -1.33);
  jack.gaze(f(CALL + 3), head(bunga), 0.95, 5).look(f(CALL + 4), 'takut.1', 5).pose(f(CALL + 5), { x: side[0] - 0.12, z: side[2], yaw: -256, hy: 0 }, 17, 'soft').pose(f(CALL + 18), { x: side[0], yaw: -252, ...kneel(jack, { low: 0.12 }), lft: 0, rft: 0, bend: 16, L: [0.1, -0.52, 0.55], R: [0.2, -0.5, 0.6] }, 15, 'soft').pose(f(CALL + 18), { y: FLOOR + 0.035 }, 8, 'soft').pose(f(CALL + 27), { lft: -72, rft: -72, y: FLOOR }, 8, 'soft');
  cue(f(CALL + 27), 'lutut', 0.8);
  // Tangan kirinya menarik tepi selimut ke dagu Bunga, yang kanan mengusap dan menahan di perutnya. Lalu telapaknya di pipinya: panas.
  const hem = (t: number) => { const u = cover.up.at(t); return bed(-0.13, 0.6 + 0.02 * u, -0.3 - 0.86 * u); };
  const stroke = (t: number) => { const u = ramp(f(TUCK - 2), f(TUCK + 14), t); return onQuilt(-0.2 + 0.08 * u, 0.08 - 0.12 * u, 0.02)(); };
  jack.pin('L', f(TUCK - 8), f(TUCK + 17), hem, { in: 9, out: 9, by: 'pinch' }).hand(f(TUCK - 5), 'L', 'cubit', 7, { roll: 56, flex: 48, dev: -20 }).pin('R', f(TUCK - 10), f(RISE + 2), stroke, { in: 10, out: 9, by: 'palm' }).hand(f(TUCK - 11), 'R', 'santai', 9, { roll: 28, flex: 7, dev: 4 }).pose(f(TUCK - 9), { re: 14, le: 0 }, 9, 'soft').pose(f(TUCK - 7), { bend: 34 }, 13, 'soft').pose(f(TUCK + 17), { bend: 41, twist: -6 }, 13, 'soft');
  cover.up.to(f(TUCK), 0.1, 14, 'soft'); cue(f(TUCK), 'selimut', 0.9);
  jack.pin('L', f(TUCK + 18), f(RISE - 1), (t) => cheek(t), { in: 11, out: 13, by: 'palm' }).hand(f(TUCK + 10), 'L', 'rata', 14, { roll: 40, flex: 8, dev: 0, ta: 20 }).look(f(TUCK + 30), 'takut.3', 6).hand(f(RISE - 14), 'L', 'santai', 14, { roll: 0, flex: 0 });
  bunga.look(f(TUCK + 22), 'sedih.1', 9, { blush: 1.1, eyeOpen: 0.8 }).gaze(f(TUCK + 20), head(jack), 0.8, 7);
  // "Tunggu Ayah, ya." Senyumnya untuk Bunga, bukan untuk dirinya.
  say(f(WAIT), 'j_tunggu', { nod: 0.4 });
  jack.look(f(WAIT - 6), 'polos.2', 8, { browTiltL: 0.75, browTiltR: 0.75 }).pose(f(WAIT - 4), { hr: 7 }, 12, 'soft').look(on(f(WAIT), 'j_tunggu', 2) + 6, 'lega.2', 7, { happy: 0, lidL: 0.6, lidR: 0.6, eyeOpen: 0.9, browTiltL: 0.8, browTiltR: 0.8 });
  bunga.look(f(WAIT + 24), 'polos.1', 9, { blush: 1.1, lidL: 0.7, lidR: 0.7, mouthCurve: 0.4 });
  wife.gaze(f(CALL + 6), head(bunga), 0.8, 8).look(f(COLD + 6), 'sedih.1', 8).gaze(f(WAIT + 6), head(jack), 0.8, 9).look(f(WAIT + 12), 'takut.3', 8);

  /* ── Bunga terakhir di sebelah botol-botol kosong ── */
  jack.gaze(f(SEE), () => v(...EMPTY), 0.8, 7).look(f(SEE + 2), 'sedih.1', 7).gaze(f(SEE + 10), () => v(...FLOWER), 0.7, 7).look(f(SEE + 16), 'kesal.1', 8);
  // Ia berdiri dan pergi. Angin dari pintu yang dibukanya menggugurkan satu kelopak.
  bunga.gaze(f(RISE + 4), head(wife), 0.4, 10);
  jack.pose(f(RISE), { ...flat, ...at0(-0.79, -1.25), y: FLOOR, yaw: -262, hip: 0.95, bend: 10, L: [0.12, -0.78, -0.24], R: [0.2, -0.9, 0.12] }, 12, 'soft').pose(f(RISE + 7), { ...at0(-1.14, -1.46), yaw: -178, bend: 7 }, 16, 'soft').hand(f(RISE + 2), 'A', 'kepal', 7).gaze(f(RISE + 8), () => k(-1.2, 1.1, -2.1), 0.7, 7);
  jack.pin('R', f(EXIT - 6), f(EXIT + 9), (t) => leafAt(t, 0.84).add(v(0, 0, 0.035)), { in: 7, out: 6, by: 'palm' }).pose(f(EXIT + 7), { ...at0(-1.5, -2.2), R: [0.1, -0.86, 0.2] }, 13, 'soft').pose(f(EXIT + 16), at0(-1.54, -3.5), 23, 'soft').gaze(f(EXIT + 6), null, 0, 6);
  roomDoor.to(f(EXIT), -1.3, 11, 'soft'); roomDoor.to(f(EXIT + 25), 0, 15, 'soft');
  draught.to(f(EXIT + 3), 0.95, 8, 'soft'); draught.to(f(EXIT + 38), 0.12, 30, 'soft'); gust.to(f(EXIT + 4), 0.8, 7, 'soft'); gust.to(f(EXIT + 34), 0, 14, 'soft'); wilt.to(f(EXIT + 5), 0.8, 7, 'soft'); wilt.to(f(PETAL + 2), 0.6, 16, 'soft');
  fall.at = f(PETAL); cue(f(PETAL), 'kelopak', 0.6);
  cue(f(RISE + 2), 'lutut', 0.5); cue(f(EXIT), 'gerendel', 0.8); cue(f(EXIT + 3), 'pintu kamar', 0.7); cue(f(EXIT + 39), 'gerendel', 0.7);
});
const S = show.find('bunga').f, PALMED = k(-0.911, 1.02, -1.286), palm = (t: number) => stage.inSet(jack.part('R', t, [0, -0.02, 0])), cheek = (t: number) => stage.inSet(bunga.part('head', t, [-0.125, -0.05, 0.1]));
const girl = head(bunga, 0.01), dad = head(jack), mom = head(wife), P = (x: number, y: number, z: number) => kamar(x, y, z), between = (a: (t: number) => T.Vector3, b: (t: number) => T.Vector3, u: number, lift = 0) => (t: number) => a(t).lerp(b(t), u).add(v(0, lift, 0));
const table = v(...FLOWER).lerp(v(...EMPTY), 0.62), glass = NECK.clone().add(v(0, 0.045, 0)), rest = v(...LAND).lerp(v(...EMPTY), 0.4).add(v(0, 0.02, 0));
const eye = path([[S(0), P(-0.34, 0.9, -1.42)], [S(FEED), P(-0.3, 0.92, -1.38)], [S(SIP), P(-0.42, 1.02, -1.2)], [S(SIP + 12), P(-0.38, 1.05, -1.14)], [S(COUGH[0] + 6), P(0.0, 1.14, -0.84)], [S(LATCH - 2), P(0.06, 1.18, -0.74)], [S(OPEN + 14), P(0.1, 1.42, 1.3)], [S(SHUT + 12), P(0.02, 1.42, 1.0)], [S(FACE + 6), P(-0.2, 1.52, -0.3)], [S(PALM - 2), P(-0.34, 1.5, -0.5)], [S(PALM + 13), P(-0.44, 1.46, -0.72)], [S(ASK - 8), P(-0.5, 1.46, -0.76)], [S(ASK + 8), P(-0.66, 1.26, -0.72)], [S(NO - 6), P(-0.5, 1.22, -0.8)], [S(NO + 7), P(-0.52, 1.34, -0.82)], [S(CALL + 2), P(-0.5, 1.34, -0.78)], [S(CALL + 24), P(0.08, 1.28, 0.14)], [S(COLD + 9), P(0.02, 1.08, -0.66)], [S(TUCK + 6), P(0.42, 1.0, -1.16)], [S(WAIT - 6), P(0.62, 0.77, -1.58)], [S(SEE + 8), P(0.58, 0.79, -1.6)], [S(EXIT - 2), P(0.12, 0.88, -1.56)], [S(PETAL + 6), P(0.1, 0.88, -1.56)], [S(LEN - 6), P(0.12, 0.94, -1.5)], [S(LEN), P(0.115, 0.935, -1.5)]]);
const at = path([[S(0), between(() => glass, mom, 0.44)], [S(FEED), between(() => glass, mom, 0.44)], [S(SIP), between(girl, mom, 0.42)], [S(SIP + 12), between(girl, mom, 0.42)], [S(COUGH[0] + 6), girl], [S(LATCH - 2), girl], [S(OPEN + 14), () => k(-0.3, 1.0, -1.7)], [S(SHUT + 12), () => k(-0.42, 1.02, -1.65)], [S(FACE + 6), between(dad, () => PALMED, 0.06)], [S(PALM - 1), between(dad, () => PALMED, 0.06)], [S(PALM + 13), palm], [S(ASK - 8), palm], [S(ASK), () => k(0.05, 0.84, -1.6)], [S(ASK + 8), mom], [S(NO - 6), mom], [S(NO + 1), () => k(0.0, 0.74, -1.7)], [S(NO + 8), dad], [S(CALL + 11), dad], [S(CALL + 23), between(dad, girl, 0.42)], [S(COLD + 9), between(dad, girl, 0.9)], [S(TUCK + 6), between(dad, girl, 0.44)], [S(WAIT - 6), between(dad, girl, 0.24)], [S(SEE + 8), between(dad, girl, 0.2)], [S(EXIT - 4), () => table.clone().add(v(0, 0.08, 0))], [S(PETAL + 5), () => table.clone().add(v(0, 0.08, 0))], [S(PETAL + 34), () => rest], [S(LEN), () => rest]]);

/* ── Cahaya: lampu minyak di samping bantal, tungku di sudut, dan bulan lewat pintu ── */
const { from, to } = inShot('bunga');
lamps.glow(from, to, { at: kamar(ROOM.stand.x - 0.02, 0.86, ROOM.stand.z + 0.24), color: 0xffc484, power: flicker(2.1, 2), reach: 4.8, decay: 0.9 });
lamps.glow(from, to, { at: kamar(ROOM.stove.x - 0.36, 0.5, ROOM.stove.z - 0.16), color: 0xff8a42, power: flicker(1.3, 5, 0.3), reach: 4.4, decay: 0.9 });
lamps.beam(from, to, { at: kamar(1.7, 1.9, 1.5), aim: kamar(-0.1, 0.8, -1.5), color: 0xffb877, power: flicker(7, 9, 0.08), angle: 38, soft: 0.8, reach: 9, near: 0.5 });
lamps.fill(from, to, { color: 0xffd9b0, power: 0.3 });
