/**
 * Uji list gerakan (src/sim/acting/actions.ts dan doors.ts): kaki yang menapak diam, lutut tidak masuk lantai dan tidak lewat batasnya,
 * tangan benar-benar di bendanya, daun pintu tidak menyapu badan, dan tidak ada bagian badan yang meloncat.
 */
import * as T from 'three';
import { DIM } from '../src/sim/dims';
import { hopDown, kneelDown, kneeWalk, knock, pickUp, shove, standUp, stepOver, stumble, teeter, throwFar } from '../src/sim/acting/actions';
import { Door } from '../src/sim/acting/doors';
import { Human } from '../src/sim/acting/human';
import { deeds, MOVES } from '../src/sim/acting/moveList';
import { travel } from '../src/sim/acting/travel';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`); };
const body = (x = 0, z = 0, yaw = 0) => new Human('uji', { x, z, yaw });
const angle = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => (a.clone().sub(b).angleTo(c.clone().sub(b)) * 180) / Math.PI;
/** Periksa satu gerakan dari frame `a` sampai `b`. */
function look(name: string, h: Human, a: number, b: number) {
  h.prepare(a - 30, b + 30);
  let slide = 0, low = 9, tight = 180, jump = 0, at = 0, over = 0;
  const parts = ['head', 'pelvis', 'L', 'R', 'LF', 'RF'] as const, was: Record<string, T.Vector3[]> = {};
  for (let t = a; t <= b; t++) {
    h.part('pelvis', t);
    const w = h.wp;
    for (const i of [0, 1] as const) {
      low = Math.min(low, w.knee[i].y); tight = Math.min(tight, angle(i ? w.pelvis.clone().add(new T.Vector3(0, 0, 0)) : w.pelvis, w.knee[i], w.ankle[i]));
      over = Math.max(over, w.ankle[i].distanceTo(w.pelvis));
    }
    for (const k of parts) (was[k] ??= []).push(h.part(k, t).clone());
  }
  for (const k of parts) for (let i = 2; i < was[k].length - 1; i++) { const p = was[k], d = p[i].distanceTo(p[i - 1]) - Math.max(p[i - 1].distanceTo(p[i - 2]), p[i + 1].distanceTo(p[i])) * 1.7; if (d > jump) { jump = d; at = a + i; } }
  for (const k of ['LF', 'RF'] as const) for (let i = 1; i < was[k].length; i++) { const p = was[k][i - 1], q = was[k][i]; if (p.y < DIM.ankleH + 0.004 && q.y < DIM.ankleH + 0.004) slide = Math.max(slide, Math.hypot(p.x - q.x, p.z - q.z)); }
  check(slide < 0.02, `${name}: telapak yang rata di lantai tidak meluncur`, `${(slide * 1000).toFixed(0)} mm per frame`);
  check(low > 0.025 && tight > 28 && over < 0.93, `${name}: lutut di atas lantai dan tidak lewat batasnya`, `terendah ${(low * 100).toFixed(0)} cm, tekukan paling tajam ${tight.toFixed(0)} derajat, kaki terpanjang ${(over * 100).toFixed(0)} cm`);
  check(jump < 0.025, `${name}: tidak ada yang meloncat`, `${(jump * 100).toFixed(1)} cm di frame ${at}`);
}

{ const h = body(), k = kneelDown(h, 0), s = standUp(h, k.to + 10); look('berlutut lalu berdiri', h, -4, s.to + 12); h.part('pelvis', k.knees[0] - 2); const first = Math.abs(h.wp.knee[1].y - h.wp.knee[0].y); check(first > 0.2, 'berlutut: satu lutut turun lebih dulu', `beda tinggi kedua lutut ${(first * 100).toFixed(0)} cm`); h.part('pelvis', k.to + 4); check(h.wp.knee[0].y < 0.09 && h.wp.knee[1].y < 0.09, 'berlutut: akhirnya kedua lututnya di lantai'); }
{ const h = body(), k = kneelDown(h, 0, { both: false, drift: -0.2 }), s = standUp(h, k.to + 10); look('setengah berlutut mundur', h, -4, s.to + 12); }
{ const h = body(), k = kneelDown(h, 0, { low: 0.8, slow: 1.3 }); look('duduk di atas tumit', h, -4, k.to + 10); }
{ const h = body(), at = new T.Vector3(-0.08, 0.02, 0.36), p = pickUp(h, 0, at), th = throwFar(h, p.to + 2, [2, 0, 16]); look('memungut lalu melempar', h, -4, th.to + 12); const d = h.part(p.hand === 'L' ? 'Ltip' : 'Rtip', p.grab).distanceTo(at); check(d < 0.03, 'memungut: ujung jarinya di bendanya', `${(d * 100).toFixed(1)} cm`); }
{ const a = body(0, -0.75), b = body(), s = shove(a, b, 4); stumble(b, s.hit, { far: 0.36 }); look('mendorong', a, 0, s.to + 10); look('terdorong', b, 0, s.hit + 44); const d = Math.min(a.part('L', s.hit + 1).distanceTo(b.part('chest', s.hit + 1, [0.075, -0.1, -0.125])), 9); check(d < 0.04, 'mendorong: telapaknya di punggung orang itu', `${(d * 100).toFixed(1)} cm`); }
for (const [along, into] of [[90, 0], [-90, 0], [0, 90]] as const) {
  const door = new Door({ hinge: [0.4, 0.2], along, into, width: 0.9 }), out = door.stand('push'), h = body(...out.at, out.yaw), name = `pintu ${along}/${into}`;
  const p = door.push(h, 6), s = door.shut(h, p.through), ins = door.stand('pull'), back = travel(h, Math.max(s.to, p.way.to) + 4, [door.spot(0.9, 1.3), ins.at], { turn: ins.yaw }), q = door.pull(h, back.to + 4, { to: [door.spot(0.5, -2.2)] });
  look(name, h, 0, q.way.to + 8);
  let off = 0, near = 9;
  for (let t = p.touch; t <= p.free; t++) off = Math.max(off, h.part(p.hand, t).distanceTo(door.handle(t, -1).add(new T.Vector3(0, 0.012, 0))));
  for (let t = q.touch; t <= q.free; t++) off = Math.max(off, h.part(q.hand, t).distanceTo(door.handle(t, 1)));
  for (let t = 0; t < q.way.to; t++) near = Math.min(near, door.clear(h.part('pelvis', t), t));
  check(off < 0.035, `${name}: telapaknya tetap di gagang selama daunnya bergerak`, `${(off * 100).toFixed(1)} cm`);
  check(near > -0.02, `${name}: daunnya tidak menyapu badannya`, `paling dekat ${(near * 100).toFixed(0)} cm`);
  check(door.open.at(q.shut + 1) < 0.01 && door.open.at(s.shut + 1) < 0.01, `${name}: tertutup rapat sesudah masuk dan sesudah keluar`);
}
{ const h = body(), at = new T.Vector3(-0.1, 1.38, 0.5), k = knock(h, 0, at, { times: 4 }); look('mengetuk', h, -4, k.to + 6); let d = 0; for (const t of k.hits) d = Math.max(d, h.part(k.hand, t).distanceTo(at)); check(d < 0.09 && k.hits.length === 4, 'mengetuk: buku jarinya sampai di pintu', `${(d * 100).toFixed(1)} cm`); const list = deeds.get(h) ?? []; check(list.length > 0 && list.every((q) => MOVES.some((m) => m.id === q.id)), 'tiap gerakan mencatat dirinya di list gerakan', `${MOVES.length} gerakan terdaftar`); }
{ // Berhadapan di papan: didorong di dada, mundur, lalu limbung di ujungnya. Yang mendorong lebih besar.
  const a = new Human('besar', { x: 0, z: 0, yaw: 0, scale: 1.1 }), b = body(0, 0.72, 180), s = shove(a, b, 4, { on: 'front', step: 0.2 }), m = stumble(b, s.hit, { way: 180, far: 0.3 }), e = teeter(b, m.to + 4, { way: 180 });
  look('mendorong di dada', a, 0, s.to + 10); look('terdorong mundur', b, 0, m.to + 2); look('limbung', b, m.to, e.to + 10);
  const d = (['L', 'R'] as const).map((k) => a.part(k, s.hit + 1).distanceTo(b.part('chest', s.hit + 1, [k === 'L' ? -0.075 : 0.075, -0.1, 0.125])));
  check(Math.max(...d) < 0.06, 'mendorong di dada: kedua telapaknya di dadanya', d.map((x) => `${(x * 100).toFixed(1)} cm`).join(' dan '));
  check(Math.abs(b.part('pelvis', m.to + 2).z - 1.02) < 0.05, 'terdorong mundur sejauh yang diminta');
}
for (const first of ['L', 'R'] as const) for (const scale of [1, 1.1]) {
  const h = new Human('uji', { x: 0, z: 0, yaw: 0, scale }), bar = 0.42, high = 0.46, o = stepOver(h, 0, { ahead: bar, high, first }), name = `melangkahi palang ${first} ${scale}`;
  look(name, h, -4, o.to + 10);
  let gap = 9;
  for (let t = 0; t <= o.to; t += 0.5) for (const k of ['LF', 'RF'] as const) { const p = h.part(k, t); for (const q of [p, h.part(k === 'LF' ? 'Ltoe' as never : 'Rtoe' as never, t)]) if (q && Number.isFinite(q.z) && Math.abs(q.z - bar) < 0.05) gap = Math.min(gap, q.y - high); }
  check(gap > 0.03, `${name}: kakinya lewat di atas palangnya`, `${(gap * 100).toFixed(0)} cm`);
}
{ const h = new Human('uji', { x: 0, y: 0.62, z: 0, yaw: 0 }), j = hopDown(h, 0, { drop: 0.62 }); look('melompat turun', h, -4, j.to + 12); check(Math.abs(h.get('y', j.to + 4)) < 0.01 && Math.abs(h.part('LF', j.to + 4).y - DIM.ankleH) < 0.03, 'melompat turun: berdiri di lantai bawah', `${h.part('LF', j.to + 4).y.toFixed(2)}`); }
{ const h = body(), k = kneelDown(h, 0), w = kneeWalk(h, k.to + 4, 0.22); look('bergeser di atas lutut', h, k.to, w.to + 6); }
console.log(bad ? `${bad} periksaan gagal` : 'list gerakan: semua baik');
process.exit(bad ? 1 : 0);
