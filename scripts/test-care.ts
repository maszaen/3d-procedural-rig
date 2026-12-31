/**
 * Uji gerak di lantai dan merawat orang (src/sim/acting/floorwork.ts, care.ts, handiwork.ts): yang pingsan jatuh karena beratnya dan berakhir
 * persis di sikap yang diminta, yang tersungkur tidak masuk lantai, dan tiap tangan benar-benar di benda atau orang yang dipegangnya.
 */
import * as T from 'three';
import { kneelDown, kneeWalk } from '../src/sim/acting/actions';
import { conk, coverMouth, feelWall, giveDrink, graze, passOver, touchGently } from '../src/sim/acting/care';
import { Door } from '../src/sim/acting/doors';
import { crumple, lieStill, riseUp, sprawled, tripDown } from '../src/sim/acting/floorwork';
import { whittle } from '../src/sim/acting/handiwork';
import { Human } from '../src/sim/acting/human';
import { flat, head } from '../src/sim/acting/moves';
import { deeds, MOVES } from '../src/sim/acting/moveList';
import { lie, sit } from '../src/sim/acting/postures';
import { travel } from '../src/sim/acting/travel';
import { WayPath } from '../src/sim/acting/wayPath';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`); };
const all: Human[] = [], body = (o: Partial<{ x: number; z: number; yaw: number; scale: number }> = {}) => { const h = new Human(`uji${all.length}`, { x: 0, z: 0, yaw: 0, ...o }); h.surface = () => 0; all.push(h); return h; }, cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
/** Titik terendah badannya di atas lantai, dan loncatan terjauh satu frame. */
function sweep(h: Human, a: number, b: number) {
  let low = 9, what = '', leap = 0, at = 0; const was = new Map<string, T.Vector3[]>();
  for (let t = a; t <= b; t++) {
    h.part('pelvis', t); const w = h.wp, s = h.home.scale;
    for (const [n, p, r] of [['kepala', w.headC, 0.16], ['lutut', w.knee[0], 0.045], ['lutut', w.knee[1], 0.045], ['siku', w.elbow[0], 0.03], ['siku', w.elbow[1], 0.03], ['pinggul', w.pelvis, 0.08]] as const) { const y = (p.y - w.pelvis.y) * s + w.pelvis.y - r * s; if (y < low) { low = y; what = `${n} F${t}`; } }
    for (const k of ['head', 'pelvis', 'L', 'R', 'LF', 'RF'] as const) { const l = was.get(k) ?? []; l.push(h.part(k, t).clone()); was.set(k, l); }
  }
  for (const p of was.values()) for (let i = 2; i < p.length - 1; i++) { const d = p[i].distanceTo(p[i - 1]) - 1.8 * Math.max(p[i - 1].distanceTo(p[i - 2]), p[i + 1].distanceTo(p[i])); if (d > leap) { leap = d; at = a + i; } }
  return { low, what, leap, at };
}
const slips = (h: Human, side: 0 | 1, a: number, b: number) => { let m = 0; for (let t = a; t <= b; t++) { h.part('pelvis', t); m = Math.max(m, h.slip[side]); } return m; };

/* ───────── Pingsan ───────── */
{
  const REACH = new T.Vector3(-0.1, 1.08, 0.5), end = sprawled({ x: 0.12, z: 0.34, y: 0, way: 0, side: 'R' }), h = body();
  h.pin('R', -20, 1, () => REACH, { in: 10, out: 0.5 }); const c = crumple(h, 0, { side: 'R', way: 0, reaching: REACH, into: end }); h.prepare(-30, 120);
  const s = sweep(h, -4, 90), hand = h.part('R', 0.5).distanceTo(REACH), last = c.at(c.to);
  check(s.low > -0.02, 'pingsan: tidak ada yang masuk lantai', `${cm(s.low)} (${s.what})`);
  check(s.leap < 0.045, 'pingsan: tidak ada yang meloncat', `${cm(s.leap)} di F${s.at}`);
  check(c.knees < c.head && c.hits - c.from > 12 && c.hits - c.from < 34, 'pingsan: lututnya dulu, lalu pinggulnya, lalu kepalanya', `${c.knees} ${c.hits} ${c.head}`);
  check(hand < 0.05, 'pingsan: berangkat dari tangan yang sedang menjangkau', cm(hand));
  check(last.pelvis.distanceTo(end.pelvis) < 0.002 && last.torso.angleTo(end.torso) < 0.01 && last.head.angleTo(end.head) < 0.01, 'pingsan: berakhir persis di sikap yang diminta');
  // Dua tempat, satu sikap: potongan gambar yang menyamakan badannya bergantung pada ini.
  const a = body(), b = body(); a.surface = b.surface = undefined; lieStill(a, 0, sprawled({ x: 5, z: -2, y: 0.6, way: 180 })); lieStill(b, 0, sprawled({ x: -30, z: 60, y: -21, way: 180 })); a.prepare(-5, 40); b.prepare(-5, 40);
  const off = Math.max(...(['head', 'L', 'R', 'LF', 'RF'] as const).map((k) => a.part(k, 20).sub(new T.Vector3(5, 0.6, -2)).distanceTo(b.part(k, 20).sub(new T.Vector3(-30, -21, 60)))));
  check(off < 1e-3, 'tergeletak: sikapnya sama persis di dua tempat', cm(off));
}
/* ───────── Tersungkur dan bangun ───────── */
{
  const h = body(); travel(h, -40, [[0, 0], [0, 12]], { speed: 2.6, rolling: true, until: 6, swing: [0, 0.8] });
  const t = tripDown(h, 0, { guard: 'L', stay: 30 }), r = riseUp(h, t.to, { guard: 'L' }); h.prepare(-50, r.to + 20);
  const s = sweep(h, -6, r.to); h.part('pelvis', t.knees + 3); const knee = Math.min(h.wp.knee[0].y, h.wp.knee[1].y);
  check(s.low > -0.03, 'tersungkur dan bangun: tidak ada yang masuk lantai', `${cm(s.low)} (${s.what})`); check(s.leap < 0.07, 'tersungkur dan bangun: tidak ada yang meloncat', `${cm(s.leap)} di F${s.at}`);
  check(knee < 0.12, 'tersungkur: lututnya sampai di lantai', cm(knee));
  const up = new T.Vector3(0, 1, 0).applyQuaternion(h.facing('chest', r.to)).y; check(up > 0.93, 'bangun dari lantai: punggungnya tegak lagi', up.toFixed(2));
}
/* ───────── Dua orang, satu benda ───────── */
{
  const a = body({ z: -0.55 }), b = body({ z: 0.55, yaw: 180 }), mid = () => new T.Vector3(0.05, 1.05, 0.02), p = passOver(a, b, { offer: 0, meet: 34, give: 50, at: mid, along: [1, 0, 0], from: 'L', to: 'R' });
  a.prepare(-20, 90); b.prepare(-20, 90); const both = Math.max(slips(a, 0, 36, 48), slips(b, 1, 36, 48));
  check(both < 0.03, 'menyerahkan: digenggam berdua sebelum dilepas', cm(both)); check(p.whose(40) === 0 && p.whose(60) === 1, 'menyerahkan: bendanya pindah sesudah dilepas');
}
{
  const MAT = 0.42, carer = body({ x: -0.94, z: -1.27, yaw: 108 }), child = body({ x: 0.23, z: -1.3, scale: 0.66 });
  child.pose(-10, { x: 0.23, z: -1.3, yaw: 0, life: 0, ...lie(child, { on: MAT, rise: 12 }) }, 1, 'cut'); child.surface = undefined;
  const k = kneelDown(carer, 0, { first: 'R', drift: 0.24, low: 0.12, brace: false }), w = kneeWalk(carer, k.to - 2, 0.23), T0 = w.to; carer.pose(T0 - 6, { bend: 34, hp: -8 }, 22, 'soft').gaze(4, head(child), 0.9, 10);
  child.pose(T0 + 26, { bend: 40, hp: 6, hy: 25 }, 22, 'soft').pose(T0 + 124, { bend: 17, hp: 0, hy: 0 }, 24, 'soft');
  const d = giveDrink(carer, child, { reach: T0 + 23, lift: T0 + 26, drink: T0 + 54, done: T0 + 108, lay: T0 + 140, sips: [T0 + 72, T0 + 86, T0 + 100] }); carer.prepare(-20, 330); child.prepare(-20, 330);
  const hold = slips(carer, 1, T0 + 54, T0 + 108), nape = slips(carer, 0, T0 + 50, T0 + 120); let far = 0; for (let t = T0 + 58; t < T0 + 104; t += 4) far = Math.max(far, child.part('head', t, [0, -0.083, 0.182]).distanceTo(carer.part('R', t)));
  check(hold < 0.03 && nape < 0.03, 'menyuapkan minum: kedua tangannya di tempatnya', `${cm(hold)} dan ${cm(nape)}`); check(far < 0.12, 'menyuapkan minum: botolnya di bibirnya', cm(far)); check(d.sip(T0 + 60) === 0 && d.sip(T0 + 110) > 0.99, 'menyuapkan minum: habis sesudah teguk terakhir');
  touchGently(child, 'R', T0 + 170, T0 + 190, T0 + 230, (t) => child.part('chest', t, [-0.05, 0.1, 0.42])); child.prepare(-20, 330); const soft = slips(child, 1, T0 + 192, T0 + 214); check(soft < 0.03, 'menyentuh pelan: ujung jarinya di titiknya', cm(soft));
}
/* ───────── Tangannya sendiri ───────── */
{
  const h = body({ scale: 0.95 }); coverMouth(h, 0, 50); h.prepare(-20, 90); const m = Math.max(slips(h, 0, 16, 46), slips(h, 1, 16, 46)), q = h.part('R', 30).distanceTo(h.part('head', 30, [0, -0.118, 0.205])); check(m < 0.03 && q < 0.08, 'menutup mulutnya: kedua telapaknya di mulutnya', cm(m));
  const w = body({ scale: 1.02 }); w.pose(-10, { ...flat, ...sit(w, { seat: 0.42, back: 0.44, wide: 0.15 }), bend: 17, hp: -9 }, 1, 'cut'); whittle(w, 0, 110, { every: 21 }); w.prepare(-20, 130); const c = Math.max(slips(w, 0, 3, 105), slips(w, 1, 3, 105)); check(c < 0.03, 'meraut kayu: kedua tangannya di kayu dan pisaunya', cm(c));
}
/* ───────── Dalam gelap ───────── */
{
  const h = body(), run = travel(h, 0, [[0, 0], [0, 9]], { speed: 2.2, rolling: true, until: 30 }), k = conk(h, 24, { hand: 'R', hold: 46 }); h.prepare(-20, 110); const s = sweep(h, 2, k.to), held = slips(h, 1, 38, 62), stop = run.at(24).z;
  check(held < 0.03, 'keningnya terbentur: tangannya di keningnya', cm(held)); check(h.part('pelvis', 60).z < stop + 0.25, 'keningnya terbentur: badannya berhenti di situ'); check(s.leap < 0.1, 'keningnya terbentur: tidak ada yang meloncat', `${cm(s.leap)} di F${s.at}`);
  const g = body(); travel(g, 0, [[0, 0], [0, 9]], { speed: 1.8, rolling: true, until: 80, swing: 0 }); feelWall(g, 'L', 0, 70, (t) => new T.Vector3(0.44, 1.22, g.lastFrame(Math.max(1, t))!.pelvis.z + 0.3), { in: 0 }); graze(g, 72, 'L'); g.prepare(-20, 110); const f = slips(g, 0, 4, 60); check(f < 0.03, 'meraba dinding: telapaknya di dindingnya', cm(f));
}
/* ───────── Pintu yang dibukakan, dan yang tidak sampai rapat ───────── */
{
  const door = new Door({ hinge: [0.4, 0.2], along: 90, into: 0, width: 0.9 }), at = door.stand('pull'), h = body({ x: at.at[0], z: at.at[1], yaw: at.yaw }), d = door.draw(h, 6); h.prepare(-20, 80);
  let off = 0, near = 9; for (let t = 16; t <= d.free; t++) off = Math.max(off, h.part(d.hand, t).distanceTo(door.handle(t, 1))); for (let t = 0; t < 70; t++) near = Math.min(near, door.clear(h.part('pelvis', t), t));
  check(off < 0.04, 'membukakan pintu: tangannya di gagangnya sampai dilepas', cm(off)); check(near > 0, 'membukakan pintu: daunnya tidak menyapu badannya', cm(near)); check(door.open.at(d.to) > 1.4, 'membukakan pintu: terbuka lebar');
  const s = door.shut(h, 70, 'behind', { ajar: 4 }); check(Math.abs((door.open.at(s.shut + 2) * 180) / Math.PI - 4) < 0.1, 'menutup pintu: tersisa celah yang diminta');
}
/* ───────── Jalur ───────── */
{
  const p = new WayPath([[0, 0], [6, 8], [2, 20]], (x, z) => 0.1 * z + 0.01 * x); let off = 0; for (let s = 1; s < p.length - 1; s += 0.7) { const q = p.at(s, 0.6, 0.4), w = p.where(q.x, q.z); off = Math.max(off, Math.abs(w.s - s), Math.abs(w.side - 0.6)); }
  check(off < 0.06, 'jalur: letak dan jaraknya bolak-balik sama', cm(off));
}
const known = new Set(MOVES.map((m) => m.id)), strange = [...new Set(all.flatMap((h) => (deeds.get(h) ?? []).map((d) => d.id)))].filter((id) => !known.has(id));
check(!strange.length, 'semua gerakannya terdaftar di MOVES', strange.join(', '));
process.exit(bad ? 1 : 0);
