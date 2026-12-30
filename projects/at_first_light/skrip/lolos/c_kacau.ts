/**
 * Lolos · 3. Berantakan. Gigitan, satu tembakan ke udara, kuda yang kaget, orang yang menabrak punggung kapten, dan koin yang tidak pernah
 * sampai ke tangannya. Tiap kejadian menyebabkan yang berikutnya, dan semuanya memberi Jack beberapa detik.
 */
import * as T from 'three';
import { rifle } from 'rigmo/assets/fieldProps';
import { kneelDown, shove } from 'rigmo/sim/acting/actions';
import { biteFree, leapAside, slammed } from 'rigmo/sim/acting/flee';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { note } from 'rigmo/sim/acting/moveList';
import { travel } from 'rigmo/sim/acting/travel';
import { Bolt } from 'rigmo/studio/acting/bolt';
import { aimRifle } from 'rigmo/studio/acting/drill';
import { gunfire } from 'rigmo/studio/acting/gunfire';
import { looseHat } from 'rigmo/studio/acting/hats';
import { fx } from './air';
import { bonds, until } from './a_koin';
import { BITE } from './b_teriak';
import { boy, captain, coin, cue, groom, HORSE, inSet, jack, level, lever, part, PLANK, ramp, rank, recruit, say, sergeant, SERGEANT_Z, show, stage, tipped, v, west1, west2, WEST, wife, world } from './panggung';

/* ───────── Dia menggigit ───────── */
const GIGIT = 58;
show.shot('gigit', GIGIT, { fstop: 3.4, shake: 0.04, cam: [{ f: 0, eye: [-44.5, 1.34, -2.28], at: (t) => wife.headAt(Math.min(t, GG(26)), -0.12), mm: 42, via: 'line' }, { f: GIGIT, eye: [-44.25, 1.36, -2.3], mm: 40 }] }, (f) => {
  wife.pose(f(-0.5), { ...flat, x: WEST.x, z: WEST.z, yaw: 88, lean: 8, L: [0.5, -0.62, -0.1], R: [0.5, -0.62, -0.1] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, { tear: 0.8 }, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1).look(f(8), 'marah.1', 5, { tear: 0.7 });
  biteFree(wife, west1, 'R', f(BITE)); cue(f(BITE), 'gigit', 0.8); say(f(BITE + 1), 'p_hei', { by: west1, nod: 0.5 });
  // Yang kedua didorongnya dengan satu tangan yang masih bebas. Lalu lari.
  shove(wife, west2, f(BITE + 5), { on: 'front', hard: 1, hands: 'R' }); wife.look(f(BITE + 4), 'marah.2', 4, { tear: 0.7 });
  west2.look(f(BITE + 13), 'syok.2', 2).look(f(BITE + 21), 'marah.2', 5); leapAside(west2, f(BITE + 14), [WEST.x + 1.3, WEST.z + 1.35], { turn: 30, high: 0.03, reel: 0.2, quick: 0.8 }); cue(f(BITE + 15), 'kain', 1);
});
const GG = show.find('gigit').f;
/** Larinya ke arah Jack, sampai tertangkap di tengah jembatan. */
const RUN = GG(BITE + 26), CAUGHT = v(-23.6, 0, -0.66);
export const dash = travel(wife, RUN, [[-44.4, -2.3], [-30, -2.2], [CAUGHT.x, CAUGHT.z]], { speed: 6.6 });
wife.gaze(RUN, head(jack), 0.7, 6).look(RUN + 4, 'takut.2', 6, { tear: 0.8 }); stage.footsteps(wife, 'lari kayu', dash.from, dash.to, 0.5);

/* ───────── "Berhenti!" Satu peluru ke udara ───────── */
const BEDIL = 34, BANG = 15;
show.shot('bedil', BEDIL, { fstop: 5, shake: 0.03, cam: [{ f: 0, eye: [-41.6, 0.92, -3.2], at: [-46.4, 1.72, -2.1], mm: 34, via: 'line' }, { f: BANG, eye: [-41.4, 0.94, -3.2], at: [-46.3, 2.05, -2.1], mm: 34, via: 'line' }, { f: BEDIL, eye: [-41.2, 0.95, -3.2], at: [-46.2, 2.1, -2.1] }], jolts: [[BANG, 0.5]] }, () => {});
const BB = show.find('bedil').f, bang = BB(BANG);
{
  const sky = (t: number) => v(-40.5, 13, -1.2 + 0.02 * (t - bang));
  west1.pose(BB(-0.5), { ...flat, x: WEST.x + 0.35, z: WEST.z - 0.62, yaw: 84, lean: 2 }, 1, 'cut').look(BB(0), 'marah.3', 4).gaze(BB(-0.5), head(wife), 0.5, 0.1);
  const g = aimRifle(stage, west1, BB(-4), BB(60), sky, (t) => ramp(BB(-3), BB(12), t) * (1 - ramp(BB(24), BB(38), t)), { blade: 16 });
  west1.gaze(BB(7), sky, 0.5, 4).kick(bang, 'lean', -2.4, 3.2, 8).kick(bang, 'twist', -6, 3, 8).look(bang, 'kesal.2', 2).look(bang + 6, 'marah.2', 5).gaze(bang + 8, head(wife), 0.7, 6);
  gunfire(stage, [{ t: bang, muzzle: g.muzzle, aim: (t) => world(sky(t)) }], { wind: [0.5, 0.1, 0.3], seed: 3 }); cue(bang, 'tembakan', 1); cue(bang + 8, 'gema tembakan', 0.8);
  // Senapannya tadi bersandar di tiang batu.
  stage.things.prop(rifle, (t) => (t < BB(-4) ? { p: world(v(-46.95, 0.34, -2.62)), q: new T.Quaternion().setFromUnitVectors(v(0, 0, 1), v(-0.1, 1, -0.02).normalize()) } : null));
  west2.pose(BB(-0.5), { ...flat, x: WEST.x + 1.2, z: WEST.z + 1.1, yaw: 96 }, 1, 'cut');
}
const chase = travel(west2, BB(6), [[-38, -2.4], [CAUGHT.x - 0.33, CAUGHT.z - 0.06]], { speed: 7.4, turn: 78 }); west2.look(BB(6), 'marah.2', 5).gaze(BB(8), head(wife), 0.7, 6);
const chase1 = travel(west1, BB(46), [[-40, -2.6], [CAUGHT.x + 0.02, CAUGHT.z - 0.55]], { speed: 6.4, turn: 36 }); west1.look(BB(44), 'marah.1', 6);

/* ───────── Koinnya masih di atas sana ───────── */
const ATAS = 14;
show.shot('masih di atas', ATAS, { fstop: 3, cam: [{ f: 0, eye: [0.62, 2.35, 0.25], at: (t) => coinTop(t), mm: 190, via: 'line', focus: (t) => coinTop(t) }, { f: ATAS }] }, (f) => {
  captain.gaze(f(-0.5), [0.6, 8, 0.1], 0.85, 0.1).look(f(-0.5), 'licik.1', 1, {}, 'cut').pose(f(-0.5), { ...flat, twist: 0, hp: 12, R: [0.16, 0.12, 0.6], re: -20 }, 1, 'cut').hand(f(-0.5), 'R', 'buka', 1, { roll: 70, flex: -40 }, 'cut');
});
const AA = show.find('masih di atas').f, coinTop = (t: number) => { const s = (t - AA(6)) / 24; return v(0.66 - 0.04 * s, 7.9 - 4.905 * s * s, 0.9 + 0.1 * s); };
coin.give(AA(-0.5), AA(ATAS), (t) => ({ p: world(coinTop(t)), q: new T.Quaternion().setFromAxisAngle(v(0.5, 0, 0.86).normalize(), (t - AA(0)) * 1.9), s: 1.45 }));

/* ───────── Kudanya ───────── */
const KAGET = 58, S0 = 3;
show.shot('kudanya lepas', KAGET, { fstop: 5, shake: 0.05, cam: [{ f: 0, eye: [-6.2, 0.86, -0.75], at: [-9.3, 1.5, -3.5], mm: 28, via: 'line' }, { f: 14, eye: [-6.15, 0.86, -0.72], at: [-9.2, 1.95, -3.4], mm: 28, via: 'line' }, { f: 38, eye: [-6.05, 0.88, -0.66], at: [-9.0, 1.72, -3.5], via: 'soft' }, { f: KAGET, eye: [-5.9, 0.9, -0.6], at: [-8.0, 1.2, -3.5], mm: 30 }], jolts: [[39, 0.5]] }, () => {});
const HH = show.find('kudanya lepas').f, startle = HH(S0);
export const bolt = new Bolt(stage, 'kuda', { ...HORSE, startle, way: [[-6.2, -3.1], [-2.4, -3.55], [2, -3.45], [8, -3.2], [40, -3.1], [58, -3.1]], to: startle + 400, top: 8.6, lead: { hand: (t) => groom.part('R', t), free: startle + 17 } });
const steed = (t: number) => bolt.at(t, stage.origin);
for (const b of bolt.beats) if (b.t < startle + 230) cue(b.t, 'kuku di kayu', Math.min(1, 0.4 + b.speed / 14), [b.x, 0, b.z]);
cue(startle + 1, 'ringkik', 1); cue(startle + 36, 'hentak kayu', 1);
{
  // Perawatnya terangkat di ujung tali kekang, lalu talinya terenggut dan dia terjengkang.
  const pull = startle + 17, bridle = (t: number) => v(-8.72, 1.28, -3.45).lerp(v(-8.62, 1.7, -3.56), ramp(startle + 2, startle + 10, t));
  groom.pin('R', -30, pull + 11, bridle, { in: 0, out: 11 }).hand(-30, 'R', 'cengkeram', 0.1, {}, 'cut').pin('L', startle + 1, pull + 12, (t) => bridle(t).add(v(0.18, -0.24, -0.18)), { in: 10, out: 12 }).hand(startle + 3, 'L', 'cengkeram', 6).hand(pull, 'A', 'buka', 4, { flex: -20 }).hand(pull + 24, 'A', 'santai', 10);
  groom.look(startle + 2, 'syok.1', 2).look(startle + 11, 'takut.2', 5).gaze(startle, (t) => v(-8.9, 1.6 + 1.0 * ramp(startle, startle + 10, t), -3.2), 0.8, 3).pose(startle + 3, { tip: 30, hip: 0.975, lean: 5, bend: -6 }, 6, 'soft');
  travelBack(groom, pull);
  say(startle + 25, 'p_awas', { by: groom, nod: 0.5 }); groom.look(startle + 26, 'takut.2', 4, { sweat: 0.8 }).gaze(startle + 34, (t) => { const s = steed(t); return v(s.x, 1.3, s.z); }, 0.9, 6);
  cue(pull, 'kain', 1);
}
/** Terhuyung mundur sesudah talinya terenggut, lengannya melayang. */
function travelBack(h: typeof groom, t: number) { const r = leapAside(h, t, [-7.75, -4.9], { high: 0.02, reel: 0.3, turn: -18 }); h.pose(t + 40, { L: [0.4, 0.25, 0.6], R: [0.5, 0.42, 0.5] }, 9, 'soft'); return r; }

/* ───────── Derapnya di atas papan ───────── */
const DERAP = 15;
show.shot('derap', DERAP, { fstop: 4, shake: 0.12, cam: [{ f: 0, eye: (t) => { const s = steed(t); return v(s.x + 2.35, 0.34, s.z + 1.25); }, at: (t) => { const s = steed(t); return v(s.x + 0.35, 0.72, s.z); }, mm: 27, via: 'line' }, { f: DERAP }] }, () => {});

/* ───────── Barisannya bubar ───────── */
const BUBAR = 30, HIT = 27;
show.shot('bubar', BUBAR, { fstop: 7, shake: 0.03, cam: [{ f: 0, eye: [-1.02, 1.56, 2.1], at: [0.1, 1.36, -1.6], mm: 28, via: 'line' }, { f: BUBAR, eye: [-0.92, 1.56, 1.92], at: [0.32, 1.34, -1.6], mm: 29 }], jolts: [[HIT, 0.35]] }, (f) => {
  // Kapten mendongak, tangannya sudah menunggu. Dia satu-satunya yang tidak menengok ke belakang.
  captain.gaze(f(-0.5), [0.62, 5, 0.1], 0.9, 0.1).look(f(-0.5), 'licik.4', 1, {}, 'cut').pose(f(-0.5), { ...flat, x: 0.98, z: -0.74, yaw: -17, twist: 0, hp: 14, bend: -4, R: [0.2, 0.42, 0.62], re: -10 }, 1, 'cut').hand(f(-0.5), 'R', 'buka', 1, { roll: 78, flex: -30 }, 'cut');
});
const RR = show.find('bubar').f, hit = RR(HIT);
/** Di sini koin itu kena ujung jarinya. */
const NICKED = v(0.6, 1.46, 0.12);
/** Kapten bertumpu di tepi jembatan sampai ia berdiri lagi. */
export const bent = { at: undefined as unknown as ReturnType<typeof slammed> };
/** Saat kapten terhantam. */
export { hit };
{
  const [a, b, c, d] = rank, scared = [a, c, d, boy];
  // Prajurit itu maju mau menghentikan kudanya, dua tangan ke depan. Kudanya tidak berhenti.
  const step = travel(b, startle + 34, [[-0.86, -3.72]], { speed: 3.2, turn: -84 }); b.pose(step.arrive - 8, { L: [0.42, 0.42, 0.72], R: [0.42, 0.42, 0.72] }, 8, 'soft').hand(step.arrive - 10, 'A', 'buka', 5, { flex: -44 }).look(startle + 36, 'marah.1', 6).gaze(startle + 36, (t) => { const s = steed(t); return v(s.x, 1.7, s.z); }, 0.8, 6);
  const leap = leapAside(b, hit - 19, [0.86, -1.46], { turn: 58, high: 0.24, reel: 0.12 }); b.look(hit - 20, 'syok.1', 2).look(hit - 11, 'takut.2', 4).gaze(leap.off, head(captain), 0.5, 5); cue(hit, 'tabrak', 1);
  // Yang lain: satu ke pagar, dua menempel di rangka, penabuh menjatuhkan pemukulnya.
  leapAside(a, startle + 48, [-3.9, -6.28], { turn: 24, high: 0.1, reel: 0.1 }); leapAside(boy, startle + 55, [-0.7, -6.25], { turn: -20, high: 0.14, reel: 0.1 }); leapAside(c, startle + 66, [2.7, -6.22], { turn: 12, high: 0.08, reel: 0.1 }); leapAside(d, startle + 72, [4.7, -6.2], { turn: 20, high: 0.06, reel: 0.1 });
  travel(b, hit + 62, [[1.55, -3.4]], { speed: 1.4, face: 190, turn: 196 }); b.pose(hit + 14, { bend: 6, hp: -8 }, 12, 'soft').look(hit + 14, 'takut.2', 6);
  scared.forEach((h, i) => { h.look(startle + 40 + i * 5, 'syok.2', 2).look(startle + 49 + i * 5, 'takut.2', 5).gaze(startle + 38 + i * 4, (t) => { const s = steed(t); return v(s.x, 1.5, s.z); }, 0.9, 5); });
  recruit.gaze(startle + 44, (t) => { const s = steed(t); return v(s.x, 1.5, s.z); }, 0.9, 5).look(startle + 46, 'takut.2', 4); leapAside(recruit, startle + 58, [2.95, -0.62], { turn: 10, high: 0.05, reel: 0.12 });
  sergeant.gaze(startle + 44, (t) => { const s = steed(t); return v(s.x, 1.5, s.z); }, 0.9, 5).look(startle + 46, 'syok.2', 2).look(startle + 54, 'takut.3', 6).pose(startle + 48, { bend: -6, L: [0.6, -0.4, 0.2], R: [0.6, -0.36, 0.2] }, 7, 'soft').pose(startle + 84, { bend: 0, L: [0.22, -0.92, 0.1], R: [0.22, -0.92, 0.1] }, 14, 'soft');
  bent.at = slammed(captain, hit, { far: 0.36, L: [1.2, 0.56, 0.02], R: [0.62, 0.56, 0.0], low: 0.52, reach: 6 }); captain.pin('R', hit + 1, hit + 11, (t) => NICKED.clone().add(v(-0.02 * (t - hit - 8), -0.02 - 0.012 * Math.abs(t - hit - 8), 0)), { in: 5, out: 6, by: 'pinch' }); captain.look(hit, 'syok.1', 3).look(hit + 9, 'takut.2', 5).gaze(hit + 2, [0.4, 0.4, 1.2], 0.5, 4);
}
/* Topinya terbang, jatuh di papan, dan tinggal di sana sampai dipungut. */
export const HAT = v(1.72, 0.06, -1.62);
/** Kapan ia dipungut dan kapan ia dipakai lagi. Diisi d_mati.ts. */
export const hat = { grab: 1e6, on: 1e6 };
{
  const T0 = hit + 1, T1 = hit + 16;
  looseHat(stage, 'kapten', T0, () => hat.on, (t) => {
    if (t >= hat.grab) {
      // Dijepit di pinggirannya. Waktu dipakai, ia diangkat lewat kanan dan diturunkan ke kepalanya.
      const s = captain.home.scale, q = captain.facing('chest', t), side = v(1, 0, 0).applyQuaternion(q), lift = ramp(hat.grab, hat.grab + 16, t), on = ramp(hat.on - 11, hat.on, t), tilt = new T.Quaternion().setFromAxisAngle(side, 0.5 * (1 - on) * lift);
      const p = captain.part('Rtip', t).addScaledVector(side, 0.27 * s).lerp(captain.part('head', t, [0, 0.096 + 0.12 * (1 - on), -0.004]), on), turn = q.clone().premultiply(tilt).slerp(captain.facing('head', t), on);
      if (lift < 1) p.lerp(world(HAT), 1 - lift);
      return { p, q: turn, s };
    }
    const u = Math.min(1, (t - T0) / (T1 - T0)), from = captain.part('crown', T0 - 0.02), p = from.clone().lerp(world(HAT), u); p.y += 0.62 * 4 * u * (1 - u) * 0.6;
    const roll = Math.max(0, t - T1), rock = Math.exp(-roll / 7) * Math.sin(roll * 0.75) * 0.32;
    return { p, e: [(1 - u) * -1.6 + rock, 0.7 + 2.4 * u, (1 - u) * 0.9], s: captain.home.scale };
  });
  cue(T1, 'topi jatuh', 0.6);
}

/* ───────── Kena ujung jarinya ───────── */
const LUPUT = 20, NICK = 5;
show.shot('luput', LUPUT, { fstop: 2.8, shake: 0.03, cam: [{ f: 0, eye: [-0.35, 1.32, 1.35], at: (t) => nickAt().lerp(captain.headAt(t), 0.25), mm: 48, via: 'line', focus: () => nickAt() }, { f: LUPUT }] }, () => {});
const LL = show.find('luput').f, nick = LL(NICK);
/** Letak ujung jarinya waktu koinnya sampai. */
const nickAt = () => NICKED.clone();
coin.give(RR(HIT - 9), nick, (t) => { const s = (nick - t) / 24, q = nickAt(); return { p: world(v(q.x + 0.05 * s, q.y + 10.6 * s - 4.905 * s * s, q.z)), q: new T.Quaternion().setFromAxisAngle(v(0.5, 0, 0.86).normalize(), -s * 40), s: 1.45 }; });
captain.gaze(nick - 3, () => NICKED, 0.4, 3).gaze(nick + 2, [0.2, 2.1, 2.2], 0.6, 4); cue(nick, 'koin kena jari', 0.9);
/** Dari jarinya, melewati muka Jack, sampai ke sungai. */
const past = coin.fly(nick, 1e6, () => world(nickAt()), v(-0.52, 3.85, 3.5), 2.4);
export const sunkAt = (() => { let t = nick; const y = () => { const p = inSet(past(t)); return p.y - level(p.x, p.z); }; while (t < nick + 100 && y() > 0) t += 0.05; return t; });

/* ───────── Lima belas meter ───────── */
const KOIN = 74;
show.shot('lima belas meter', KOIN, { fstop: 5.6, cam: [{ f: 0, eye: [1.05, 2.72, 1.32], at: (t) => fallEye(t), mm: 33, via: 'line', focus: (t) => fallEye(t) }, { f: 14, mm: 40, via: 'soft' }, { f: 40, mm: 130, via: 'line' }, { f: KOIN, mm: 112 }] }, (f) => {
  jack.pose(f(-0.5), { ...flat, twist: 0, lean: 0 }, 1, 'cut').look(f(-0.5), 'marah.1', 1, { tear: 0.5 }, 'cut').gaze(f(-0.5), (t) => inSet(past(Math.min(t + 7, SUNK))), 0.85, 0.1).look(f(8), 'sadar.3', 5, { tear: 0.4 });
});
const SUNK = sunkAt(), fallEye = (t: number) => { const p = inSet(past(Math.min(t, SUNK))); return t < SUNK ? p : v(p.x, level(p.x, p.z), p.z); };
coin.give(SUNK, SUNK + 400, (t) => { const p = past(SUNK).clone(), s = (t - SUNK) / 24, big = coin.far(p, t); return { p: p.add(v(0.12 * Math.sin(s * 5), -0.75 * s, 0.35 * s)), e: [Math.sin(s * 6) * 0.9, s * 2, Math.cos(s * 5) * 0.8], s: big }; });
fx.ring(SUNK, () => past(SUNK).clone(), { r: 1.15, life: 2.2, foam: 0.15, alpha: 0.95 }).ring(SUNK + 5, () => past(SUNK).clone(), { r: 0.8, life: 1.9, foam: 0.1, alpha: 0.8 }).spurt(SUNK, () => past(SUNK).clone(), { up: 3.1, wide: 0.35, n: 26, size: 0.014 }); cue(SUNK, 'koin masuk air', 0.8);

/* ───────── "Kapten? Koinnya?" ───────── */
const HENING = 122, TANYA = 52;
show.shot('koinnya', HENING, { setups: [
  { f: 0, name: 'kapten', fstop: 4, cam: [{ f: 0, eye: [-0.42, 1.06, 2.1], at: [1.0, 0.98, -0.36], mm: 56, via: 'line' }, { f: TANYA, eye: [-0.36, 1.07, 1.98], mm: 58 }] },
  { f: TANYA, name: 'sersan', fstop: 3.4, cam: [{ f: TANYA, eye: [1.42, 1.5, -0.3], at: (t) => sergeant.headAt(t, -0.1), mm: 52, via: 'line' }, { f: HENING, eye: [1.36, 1.52, -0.4], mm: 54 }] },
] }, (f) => {
  // Telapaknya kosong. Dia mencari koin itu di air, dan tidak ada siapa-siapa yang berani tertawa.
  captain.gaze(f(2), () => { const p = inSet(past(SUNK)); return v(p.x, p.y, p.z); }, 0.9, 8).look(f(6), 'bingung.3', 8).look(f(30), 'kesal.3', 10); breathe(captain, f(0), f(HENING + 40), { rate: 30, deep: 0.8 });
  sergeant.gaze(f(4), () => inSet(past(SUNK)), 0.9, 9).look(f(8), 'bingung.3', 8).gaze(f(TANYA - 6), head(captain), 0.7, 9);
  say(f(TANYA + 5), 's_koin', { nod: 0.3 }); sergeant.look(f(TANYA + 4), 'takut.3', 5).pose(f(TANYA + 8), { bend: 5, hp: -4, hr: 5, R: [0.26, -0.5, 0.5] }, 14, 'soft').hand(f(TANYA + 6), 'R', 'buka', 9, { roll: -40 }).pose(f(TANYA + 48), { R: [0.22, -0.92, 0.1] }, 16, 'soft').hand(f(TANYA + 48), 'R', 'santai', 10).gaze(f(TANYA + 32), [0, 0.6, -1.2], 0.8, 8).gaze(f(TANYA + 48), head(captain), 0.7, 8);
  rank[1].look(f(4), 'takut.3', 6).gaze(f(8), head(captain), 0.7, 8);
  for (const h of [rank[0], rank[2], rank[3], boy, recruit]) h.gaze(f(10 + h.home.seed % 9), head(captain), 0.7, 8).look(f(14 + h.home.seed % 9), 'takut.3', 8);
});

/* ───────── Istrinya tertangkap di tengah jembatan. Jack menarik ───────── */
const TARIK = 132, LIHAT = 26, SAKIT = 64, KULIT = 92, OUT = 112;
show.shot('tarik', TARIK, { setups: [
  { f: 0, name: 'jack', fstop: 3, cam: [{ ...single(jack, show.now?.f ?? ((n) => n), 0, { size: 'close', from: 30, mm: 68, x: 0.16 }), eye: [-0.78, 2.12, 0.6], at: (t) => jack.headAt(t, -0.05), via: 'line' }, { f: LIHAT, mm: 70 }] },
  { f: LIHAT, name: 'istri', fstop: 5.6, shake: 0.03, cam: [{ f: LIHAT, eye: [-3.4, 1.9, -1.1], at: [CAUGHT.x + 0.1, 0.78, CAUGHT.z - 0.1], mm: 190, via: 'line' }, { f: SAKIT, mm: 204 }] },
  { f: SAKIT, name: 'muka', fstop: 2.8, cam: [{ f: SAKIT, eye: [-0.6, 2.14, 0.98], at: (t) => jack.headAt(t, -0.02), mm: 80, via: 'line' }, { f: KULIT, mm: 86 }] },
  { f: KULIT, name: 'tangan', fstop: 3, shake: 0.03, cam: [{ f: KULIT, eye: [0.3, 1.72, 3.18], at: part(jack, 'pelvis', [0, 0.02, -0.17]), mm: 74, via: 'line' }, { f: TARIK, eye: [0.3, 1.74, 3.1], mm: 74 }] },
] }, (f) => {
  jack.gaze(f(-0.5), head(captain), 0.5, 0.1).look(f(2), 'sadar.3', 6, { tear: 0.4 }).gaze(f(14), head(wife), 0.9, 8).look(f(18), 'takut.2', 6, { tear: 0.6 }).pose(f(14), { twist: 20 }, 12, 'soft');
  // Dia di lantai, dua orang menahannya. Matanya tidak lepas dari Jack.
  wife.look(f(LIHAT + 4), 'sakit.2', 6, { tear: 1 });
  // Tidak dilonggarkan lagi. Ditarik.
  say(f(SAKIT - 18), 'j_tarik', { nod: 0.2 }); jack.look(f(SAKIT - 4), 'marah.2', 6, { tear: 0.5, sweat: 0.7 }).gaze(f(SAKIT - 2), [-1.4, 1.2, -0.6], 0.5, 8).pose(f(SAKIT - 2), { bend: 9, hp: -10, twist: 6, side: 5, lean: 1.5 }, 14, 'soft').look(f(SAKIT + 14), 'sakit.2', 6, { sweat: 0.9 });
  jack.tremble(f(SAKIT), f(OUT), 1.1, 10); jack.hand(f(SAKIT - 8), 'R', 'kuncup', 8, { flex: 2 }).hand(f(SAKIT - 6), 'L', 'cengkeram', 7, { flex: -16 });
  bonds.strain.to(f(SAKIT - 4), 1.5, 14, 'soft'); bonds.loose.to(f(KULIT), 1.0, 14, 'soft'); jack.hands[1].ch.flex.buzz(f(KULIT), f(OUT), 3.4, 10, 3); jack.hands[1].ch.dev.buzz(f(KULIT), f(OUT), 2.4, 8.4, 5);
  jack.pose(f(OUT - 3), { twist: -12, side: -4, R: [0.42, -0.72, -0.3] }, 5, 'snap').pose(f(OUT + 6), { twist: 0, side: 0 }, 8, 'soft'); jack.look(f(OUT - 2), 'sakit.5', 3, { sweat: 0.8 });
  cue(f(SAKIT + 2), 'serat', 1); cue(f(KULIT + 4), 'serat', 1); cue(f(OUT), 'tangan lepas', 1);
  note(jack, f(SAKIT), 'menarik tangan dari ikatan', 'jempol dilipat ke telapak, satu tangan keluar');
  captain.gaze(f(OUT - 18), head(jack), 0.8, 8).look(f(OUT - 14), 'bingung.3', 6);
});
const TT = show.find('tarik').f; bonds.slipOut('right', TT(OUT), 6);
/* Penjaga-penjaganya memegang lengannya dari belakang, dia berlutut. */
export const heldAt = Math.max(dash.arrive, chase.arrive) + 2;
/** Genggaman kedua penjaga di lengannya. `t1` = kapan mereka melepaskannya. */
export const letGo = { pins: [] as Array<typeof west1.newest> };
{
  // Satu menahan kedua lengannya dari belakang, di lengan atasnya, ke mana pun lengannya bergerak. Yang satu lagi menahan bahunya.
  const arm = (s: 'L' | 'R') => (t: number) => { const a = wife.part('chest', t, [s === 'L' ? 0.151 : -0.151, -0.045, 0]), i = s === 'L' ? 0 : 1; return a.lerp(wife.wp.elbow[i].clone().sub(wife.wp.pelvis).multiplyScalar(wife.home.scale).add(wife.wp.pelvis), 0.55); };
  kneelDown(wife, heldAt - 8, { slow: 0.7, brace: false }); wife.pose(heldAt + 2, { y: 0.035 }, 10, 'soft').pose(heldAt - 6, { L: [0.62, -0.5, -0.34], R: [0.62, -0.5, -0.34], lean: 0, bend: 10 }, 12, 'soft').look(heldAt - 4, 'sakit.2', 6, { tear: 0.9 }).gaze(heldAt - 6, head(jack), 0.8, 8);
  for (const s of ['L', 'R'] as const) { west2.pin(s, heldAt - 4, 1e7, arm(s), { space: 'world', in: 8, out: 10 }).hand(heldAt - 4, s, 'genggam', 6); letGo.pins.push(west2.newest); } west2.pose(heldAt, { bend: 46, hp: 34 }, 14, 'soft');
  west1.pin('L', chase1.arrive - 2, 1e7, (t) => wife.part('chest', t, [0.15, 0.035, -0.02]), { space: 'world', in: 9, out: 10, by: 'palm' }).hand(chase1.arrive - 2, 'L', 'longgar', 6); letGo.pins.push(west1.newest); west1.pose(chase1.arrive, { bend: 32, hp: 18 }, 14, 'soft');
}

/* ───────── "Turun! Turun, bodoh!" ───────── */
const TURUN = 50;
show.shot('turun', TURUN, { fstop: 3.4, shake: 0.03, cam: [{ f: 0, eye: [-0.2, 1.36, 1.5], at: (t) => captain.headAt(t, -0.02), mm: 50, via: 'line' }, { f: TURUN, mm: 56 }] }, (f) => {
  captain.look(f(-0.5), 'bingung.3', 1, {}, 'cut').gaze(f(-0.5), (t) => inSet(jack.part('chest', t)), 0.8, 0.1).look(f(3), 'syok.2', 2).look(f(10), 'marah.3', 4);
  say(f(5), 'k_turun', { nod: 0.7 }); captain.kick(f(6), 'bend', 8, 4, 7).kick(f(26), 'bend', 9, 4, 8);
  sergeant.gaze(f(4), head(captain), 0.7, 5).look(f(8), 'takut.2', 5).gaze(f(30), [0, 0.6, -1.4], 0.9, 6);
});

/* ───────── Sepatunya terangkat ───────── */
const ANGKAT = 16, LIFT = 4;
show.shot('angkat', ANGKAT, { fstop: 4, shake: 0.03, cam: [{ f: 0, eye: [-1.16, 0.96, -2.72], at: [0.02, 0.76, -1.5], mm: 36, via: 'line' }, { f: ANGKAT, eye: [-1.12, 0.98, -2.62], at: [0.04, 0.88, -1.6], mm: 36 }] }, () => {});
/** Papannya mulai menjungkit. */
export const TIP = show.find('angkat').f(LIFT + 9);
{
  const A = show.find('angkat').f, board = (t: number) => (t < TIP ? 0 : Math.min(74, 0.5 * 9.81 * 0.62 * ((t - TIP) / 24) ** 2 * 57.3 * 0.55));
  leapAside(sergeant, A(LIFT), [0.86, -2.35], { drop: PLANK.top, high: 0.05, reel: 0.1, turn: -20, quick: 0.86 }); recruit.gaze(A(-6), head(jack), 0.8, 8).look(A(-2), 'takut.2', 5).kick(A(LIFT + 4), 'bend', -5, 3, 8);
  sergeant.pose(A(-0.5), { ...flat, x: 0, z: SERGEANT_Z, yaw: 0, L: [0.3, -0.86, 0.1], R: [0.3, -0.86, 0.1] }, 1, 'cut');
  for (let t = TIP; t <= TIP + 40; t++) lever.angle.to(t, board(t), 1, 'line');
  tipped.at = TIP; until.tip = TIP; cue(TIP - 4, 'kayu', 1); cue(TIP + 6, 'papan jatuh', 1);
}
