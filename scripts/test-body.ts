/** Badan sungguhan di film akting: batas sendi, lengan di luar kepala dan benda padat, jari yang benar-benar mencubit, tatapan yang
 *  sampai, tali dan papan pengungkit, langkah kaki, dan aturan yang menangkap kesalahannya. npm test body */
import * as T from 'three';
import { FINGERS, fingertips, HandModel, THUMB } from '../src/assets/hand';
import { silverDollar } from '../src/assets/fieldProps';
import { clearArm, nearest, solidBox, solidRod, torsoGap, type Room } from '../src/sim/acting/anatomy';
import { findGrip } from '../src/sim/acting/grip';
import { HAND_SHAPES } from '../src/sim/acting/handshapes';
import { Human, type Pose } from '../src/sim/acting/human';
import { breathe, stand } from '../src/sim/acting/idle';
import { flat, head } from '../src/sim/acting/moves';
import { kneel, legsUp, lie, sit } from '../src/sim/acting/postures';
import { orbit, path, rail } from '../src/sim/acting/rail';
import { DIM } from '../src/sim/dims';
import { mulberry32 } from '../src/sim/mathx';
import { StickmanView } from '../src/sim/view';
import { Crowd } from '../src/studio/acting/crowd';
import { drummer, orderArms, salute } from '../src/studio/acting/drill';
import { HangRope, Pendant, WristBonds } from '../src/studio/acting/ropes';
import { filmRules } from '../src/studio/acting/rules';
import { Stage } from '../src/studio/acting/stage';
import { CAST } from '../src/studio/cast';
import { filmSetSpec, type FilmSetActors } from '../src/studio/filmSets';
import { Wardrobe } from '../src/studio/models';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), rnd = mulberry32(41), span = (a: number, b: number) => a + (b - a) * rnd();

/* ───────── Lengan: 4000 permintaan sembarang, dengan dan tanpa jeruji di depan ───────── */
{
  const L1 = DIM.upperArm, L2 = 0.252, bars = [-0.2, 0, 0.2].map((x) => solidRod('jeruji', [x, 0.4, 0.42], [x, 1.8, 0.42], 0.018)), pelvis = v(0, 0.95, 0), chestQ = new T.Quaternion(), away = v(0, 0, 0);
  let inHead = 0, inBody = 0, inBar = 0, long = 0, bent = 0;
  const worst: string[] = [];
  for (let i = 0; i < 4000; i++) {
    chestQ.setFromEuler(new T.Euler(span(-0.2, 0.4), span(-0.5, 0.5), span(-0.2, 0.2)));
    const up = v(0, 1, 0).applyQuaternion(chestQ), sd = i % 2 ? -1 : 1, shoulder = v(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(chestQ).add(pelvis), headC = pelvis.clone().addScaledVector(up, DIM.torsoLen + DIM.neck + DIM.headR);
    const hand = shoulder.clone().add(v(span(-0.5, 0.5), span(-0.5, 0.55), span(-0.4, 0.5))), pole = v(span(-1, 1), span(-1, 0.4), span(-1, 0.4)).normalize(), fenced = i % 3 === 0;
    const room: Room = { pelvis, chestQ, head: headC, solid: fenced ? (p, out) => { let least = Infinity; for (const b of bars) { const d = b.gap(p, away); if (d < least) { least = d; out?.copy(away); } } return least; } : undefined };
    clearArm(sd as 1 | -1, shoulder, hand, pole, L1, L2, room);
    const axis = hand.clone().sub(shoulder), d = axis.length(), along = (L1 * L1 + d * d - L2 * L2) / (2 * d), side = pole.clone().addScaledVector(axis.normalize(), -pole.dot(axis)).normalize(), elbow = shoulder.clone().addScaledVector(axis, along).addScaledVector(side, Math.sqrt(Math.max(0, L1 * L1 - along * along)));
    if (d > L1 + L2 + 1e-3) long++;
    if (d < nearest(L1, L2) - 1e-3) bent++;
    const inv = chestQ.clone().invert();
    for (let u = 0; u <= 1; u += 0.1) for (const p of [elbow.clone().lerp(hand, u), shoulder.clone().lerp(elbow, 0.5 + u / 2)]) {
      if (p.distanceTo(headC) < DIM.headR - 0.004) { inHead++; const deep = DIM.headR - p.distanceTo(headC); if (deep > 0.02) worst.push(`${i} ${(deep * 100).toFixed(1)}cm u${u.toFixed(1)} fenced${fenced} d${d.toFixed(2)} hand ${hand.clone().sub(headC).toArray().map((x) => x.toFixed(2)).join(',')} elbow ${elbow.clone().sub(headC).toArray().map((x) => x.toFixed(2)).join(',')}`); }
      if (torsoGap(p, room, inv) < -0.02) inBody++;
      if (fenced && room.solid!(p) < 0) inBar++;
    }
  }
  const all = 4000 * 22;
  if (process.env.RINCI) console.log(worst.length, worst.filter((_, i) => i % Math.ceil(worst.length / 14) === 0).join('\n'));
  check(!long && !bent, 'lengan tidak memanjang, siku tidak menekuk lewat batas', `${long} memanjang, ${bent} terlalu tekuk`);
  check(inHead < all * 0.0005, 'lengan lewat di luar kepala', `${inHead} dari ${all} titik`);
  check(inBody < all * 0.004, 'lengan lewat di luar badan', `${inBody} dari ${all} titik`);
  check(inBar < (all / 3) * 0.006, 'lengan lewat di sela jeruji', `${inBar} dari ${Math.round(all / 3)} titik`);
}
{
  const box = solidBox('peti', [1, 0.5, 0], [0.6, 1, 0.4], 90), n = v(0, 0, 0);
  // Diputar 90 derajat: lebarnya jadi searah z.
  check(Math.abs(box.gap(v(1, 0.5, 0.5), n) - 0.2) < 1e-6 && n.z > 0.99 && box.gap(v(1, 0.5, 0)) < 0 && Math.abs(box.gap(v(1.7, 0.5, 0)) - 0.5) < 1e-6, 'jarak ke kotak yang diputar benar');
}

/* ───────── Jari ───────── */
for (const sd of [1, -1] as const) {
  const gap = (['cubit', 'tunjukkan'] as const).map((k) => { const p = fingertips(sd, HAND_SHAPES[k]); return p.thumb.distanceTo(p.index); });
  // Jarak antar tengah ujung jari: jari-jari jempol dan telunjuk dijumlahkan = kulitnya bersentuhan.
  const skin = THUMB.r[1] + FINGERS[0].r[1];
  check(gap.every((g) => g > skin - 0.006 && g < skin + 0.0015), `jempol dan telunjuk ${sd > 0 ? 'kiri' : 'kanan'} bertemu`, gap.map((g) => `${(g * 1000).toFixed(1)} mm`).join(', '));
}
{
  const hand = new HandModel(1, new T.MeshBasicMaterial(), new T.MeshBasicMaterial(), null);
  let odd = 0;
  for (const s of Object.values(HAND_SHAPES)) { hand.pose(s); hand.group.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray()].every(Number.isFinite)) odd++; }); }
  check(!odd, `${Object.keys(HAND_SHAPES).length} bentuk tangan tergambar`);
}

/* ───────── Rel kamera ───────── */
{
  const f = rail([[0, 1], [10, 3], [20, 3], [40, -2]]), p = path([[0, [0, 0, 0]], [10, () => v(1, 2, 3)], [20, [4, 4, 4]]]), ring = orbit([1, 0, 2], { angle: () => 90, r: () => 3, y: () => 1.5 });
  let over = 0, last = f(0), jolt = 0;
  for (let t = 0; t <= 40; t += 0.25) { const y = f(t); if (y > 3 + 1e-9 || y < -2 - 1e-9) over++; jolt = Math.max(jolt, Math.abs(y - last)); last = y; }
  check(f(10) === 3 && f(-5) === 1 && f(99) === -2 && !over && jolt < 0.12, 'rel lewat kuncinya, mulus, tidak pernah melewatinya');
  check(v(...p(10)).distanceTo(v(1, 2, 3)) < 1e-9 && v(...ring(0)).distanceTo(v(4, 1.5, 2)) < 1e-9, 'jalur kamera dan putaran mengitari orang');
}

/* ───────── Siku yang berpindah sisi, sikap badan, lari, dan pencari pegangan ───────── */
{
  // Telapaknya bergeser sedikit di depan perut, tapi jalan lengannya yang bebas pindah dari satu sisi ke sisi lain.
  const reach = (steady: boolean, seed = 1) => { const h = new Human('siku', { x: 0, z: 0, yaw: 0, stride: 3, steady, seed }); h.solids = [solidBox('meja', [0, 0.74, 0.52], [1.4, 0.05, 0.6])]; return h.pose(-20, { ...flat, x: 0, z: 0, hip: 0.95, bend: 13 }, 1, 'cut').hand(-20, 'R', 'santai', 1, { roll: -1, flex: 17 }, 'cut').pin('R', -20, 60, (t) => v(-0.19, 1.12, 0.12).lerp(v(-0.27, 1.11, 0.25), Math.min(1, Math.max(0, t / 40))), { in: 0, out: 0 }).prepare(-20, 60); };
  const elbow = (h: Human, t: number) => h.bones(t).find((q) => q[0] === 'lengan atas kanan')![2], leap = (h: Human) => { let m = 0; for (let t = 1; t <= 45; t++) m = Math.max(m, elbow(h, t).distanceTo(elbow(h, t - 1))); return m; }, calm = reach(true);
  // Kapan sikunya berpindah tergantung gerak kecil badan orangnya, jadi diukur di enam orang.
  const people = [0, 1, 2, 3, 4, 5], raw = Math.min(...people.map((k) => leap(reach(false, k)))), soft = Math.max(...people.map((k) => leap(reach(true, k))));
  check(raw > 0.2 && soft < 0.058, 'siku yang berpindah sisi berputar halus', `${(raw * 100).toFixed(0)} cm per frame jadi ${(soft * 100).toFixed(1)} cm`);
  const spots = [3, 17, 22, 26, 31, 44], once = spots.map((t) => elbow(calm, t).toArray().join()), back = [...spots].reverse().map((t) => elbow(calm, t).toArray().join()).reverse();
  check(once.join('|') === back.join('|') && spots.map((t) => elbow(reach(true), t).toArray().join()).join('|') === once.join('|'), 'siku itu sama saat digeser maju mundur');
}
{
  const body = (p: (h: Human) => Pose, scale = 1) => { const h = new Human('sikap', { x: 0, z: 0, yaw: 0, scale, stride: 3 }); return h.pose(-20, { ...flat, x: 0, z: 0, y: 0.2, ...p(h) }, 1, 'cut').prepare(-20, 20); }, low = (h: Human, name: string) => { const b = h.bones(0).find((q) => q[0] === name)!; return b[2]; };
  const seat = body((h) => sit(h, { seat: 0.45, back: 0.36 }), 1.05), knees = body((h) => kneel(h, { low: 0.4 })), bed = body((h) => lie(h, { on: 0.55 }), 0.66), boss = body((h) => legsUp(h, { seat: 0.47, L: [0, 0.74, 0.88], R: [-0.1, 0.84, 0.86] }), 1.1);
  const rump = seat.part('pelvis', 0).y - 0.2, sole = Math.max(...(['LF', 'RF'] as const).map((k) => Math.abs(seat.part(k, 0).y - 0.2 - DIM.ankleH * 1.05))), knee = low(knees, 'paha kiri').y - 0.2, flatOut = [bed.part('head', 0).y, bed.part('pelvis', 0).y, bed.part('LF', 0).y].map((y) => y - 0.55), high = low(boss, 'paha kiri').y;
  check(Math.abs(rump - 0.45 - 0.108 * 1.05) < 0.02 && sole < 0.02, 'duduk: pantat di dudukan, telapak di lantai', `${rump.toFixed(2)} m, telapak ${(sole * 100).toFixed(1)} cm`);
  check(knee > 0.02 && knee < 0.1 && flatOut.every((y) => y > -0.02 && y < 0.26), 'berlutut: lutut di lantai. Berbaring: badannya rata di kasur', `${(knee * 100).toFixed(0)} cm, ${flatOut.map((y) => (y * 100).toFixed(0)).join(' ')} cm di atas kasur`);
  check(high > boss.part('pelvis', 0).y + 0.1, 'kaki di atas meja: lututnya menekuk ke atas');
}
{
  const s = new Human('pegang', { x: 0, z: 0, yaw: 0, stride: 3 }).pose(-20, { ...flat, x: 0, z: 0, bend: 12 }, 1, 'cut').prepare(-20, 20), [g] = findGrip(s, 0, 'R', v(-0.16, 1.05, 0.42), { fingers: [0.2, -0.3, 1], back: [0, 1, 0.2] });
  check(g.shaky < 12 && g.slip < 5 && g.off < 30, 'pencari pegangan menemukan sudut yang tidak gampang terbalik', JSON.stringify(g));
}

/* ───────── Panggung kecil: terikat di papan pengungkit, prajurit memberi hormat, penabuh, penjaga bersenapan ───────── */
const stage = new Stage({ id: 'uji_badan', origin: [3, 1, -2], pace: 1, seed: 5 }), { show, cue } = stage, lever = stage.lever({ y: 0.5, z: 0 }, 2, 0.02);
stage.solids.push(solidBox('pagar', [0, 0.98, -1.35], [6, 0.08, 0.08]));
const tawanan = stage.person('tawanan', { look: 'farmer_jack', x: 0, y: 0.5, z: 1.8, yaw: 180, stride: 3, space: lever.on(1.8) }), perwira = stage.person('perwira', { look: 'redrock_captain', x: 3, z: -2.2, yaw: -90, stride: 3.4 });
const bonds = new WristBonds(stage, tawanan, { from: -30, to: 1e6 }), rope = new HangRope(stage, tawanan, { from: -30, to: 1e6, beam: [0, 4, 2], slack: 0.1 }), medal = new Pendant(stage, tawanan, () => silverDollar(), { from: -30, to: 1e6 });
show.shot('uji', 150, { cam: [{ f: 0, eye: [2.6, 1.8, 5.4], at: [0.6, 1.2, 0], mm: 24 }, { f: 150, eye: [2.4, 1.8, 5], at: [0.6, 1.2, 0], mm: 24 }] }, (f) => {
  tawanan.pose(f(-0.5), { ...flat, x: 0, y: 0.5, z: 1.8, yaw: 180, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(perwira), 0.4, 0.1).gaze(f(60), [-4, 0, 6], 0.6, 6);
  breathe(tawanan, f(0), f(149), { rate: 34, deep: 0.8 });
  bonds.strain.to(f(20), 1, 8, 'soft'); bonds.loose.to(f(40), 0.5, 8, 'soft'); lever.angle.to(f(50), 2, 6, 'slam'); lever.angle.to(f(80), 0, 5, 'slam');
  perwira.pose(f(-0.5), { ...flat, x: 3, z: -2.2, yaw: -90, hip: 0.965 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(tawanan), 0.6, 0.1).layer('x', f(0), f(60), (t) => 3 - 0.04 * t, { in: 0, out: 0, set: true }).body.to(f(40), { x: 0.6 }, 0.1, 'cut');
  salute(perwira, f(80), 40);
});
const crowd = new Crowd(stage), guard = crowd.person({ id: 'penjaga', look: 'redrock_private' }, -1.4, -2.6, 20), boy = crowd.person({ id: 'penabuh', look: 'redrock_drummer', scale: 0.9 }, 1.8, -3.2, -10), beats: number[] = [];
stand(guard, crowd.from, crowd.to, { at: [head(tawanan), null], hands: 'L', every: 40 }); orderArms(stage, guard, crowd.from, crowd.to);
for (let t = 5; t < 150; t += 14) beats.push(t);
drummer(stage, boy, beats, crowd.from, crowd.to, (t) => cue(t, 'tambur', 0.6));
stage.footsteps(perwira, 'langkah', 0, 149, (t) => 0.4 + t / 1000);
stage.open();

const cable = rope.line.at(70), run = cable.slice(1).reduce((s, p, i) => s + p.distanceTo(cable[i]), 0), again = [140, 10, 70].map((t) => rope.line.at(t)[11].toArray().join())[2];
check(again === cable[11].toArray().join() && Math.abs(cable[0].y - 5) < 1e-6 && run > 1.2 && run < 2.4, 'tali gantungan menggantung dari baloknya, sama saat digeser maju mundur', `${run.toFixed(2)} m`);
check(rope.taut(66) > rope.taut(30) + 0.2 && rope.taut(66) <= 1, 'talinya menegang saat papannya turun', `${rope.taut(30).toFixed(2)} ke ${rope.taut(66).toFixed(2)}`);
check(Math.abs(lever.drop(0, 70)) < 1e-9 && lever.drop(1.8, 70) < -0.05 && lever.drop(-1, 70) > 0.02, 'papan pengungkit turun di satu ujung, naik di ujung lain');
check(medal.swing.end(60).p.distanceTo(tawanan.part('chest', 60)) < 0.45, 'liontin tetap di dada');
const steps = perwira.footfalls(0, 149), walked = steps.filter((s) => s.t <= 64);
check(walked.length >= 3 && walked.length <= 8 && steps.length - walked.length <= 3 && walked.every((s, i) => !i || (s.side !== walked[i - 1].side && Math.abs(s.t - walked[i - 1].t - 14) < 1.5)), 'langkah kiri kanan bergantian dengan irama tetap, dan diam saat berhenti', walked.map((s) => `${s.side}${s.t}`).join(' '));
check(stage.cues.filter((c) => c.name === 'langkah').length === steps.length && stage.cues.some((c) => c.name === 'tambur'), 'bunyi langkah tepat saat sepatunya menapak');

const set = filmSetSpec('uji_badan')!.build({ scene: new T.Scene(), root: new T.Group() }), actors = new Map(Object.entries(stage.looks).map(([id, look]) => { const view = new StickmanView(); return [id, { view, wardrobe: new Wardrobe(CAST.find((c) => c.id === look)!, view) }] as const; }));
const cast = { actors, horses: new Map(), locate: () => null } as unknown as FilmSetActors;
{
  // Garis luarnya satu, tipis, dan ada di semua ruas lengan, bukan cuma di kepala dan tangan.
  const line = [...actors.values()].map(({ view }) => { const ink = view.group.getObjectByName('BodyInk') as T.SkinnedMesh | undefined, wide = ink?.geometry.attributes.inkWide.array as Float32Array | undefined; return { arms: !!ink && [...view.upper, ...view.fore].every((o) => ink.skeleton.bones.includes(o as unknown as T.Bone)), most: wide ? Math.max(...wide) : 1, old: view.torsoOutCyl.visible }; });
  check(line.every((q) => q.arms && q.most < 0.0031 && !q.old), 'garis luar tipis menyambung dari badan sampai pergelangan', `paling tebal ${(Math.max(...line.map((q) => q.most)) * 1000).toFixed(1)} mm`);
}
for (let f = 0; f < show.film24; f += 7) set.update(f / 24, cast);
set.hide();
for (const [ok, name, detail] of filmRules(stage, { crowd: 1 })) check(ok, name, detail);

/* ───────── Yang salah tertangkap: badan menembus tiang, pegangan yang tidak terjangkau, sasaran di balik punggung ───────── */
const wrong = new Stage({ id: 'uji_badan_salah', pace: 1 });
wrong.solids.push(solidRod('tiang', [0.9, 0, 0], [0.9, 3, 0], 0.05));
const a = wrong.person('a', { look: 'farmer_jack', x: 0, z: 0, yaw: 0 });
wrong.show.shot('salah', 100, { cam: [{ f: 0, eye: [0.6, 1.6, 7], at: [0.6, 1.3, 0], mm: 30 }] }, (f) => {
  a.pose(f(-0.5), { ...flat, x: 0, z: 0 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').pose(f(10), { x: 0.9 }, 40, 'soft').gaze(f(4), [0, 1.4, -6], 0.4, 4);
  a.pin('R', f(60), f(90), [-3, 1.2, 1], { in: 4, out: 4 });
});
wrong.open();
const caught = [...filmRules(wrong, { crowd: 0 })].filter(([ok]) => !ok).map(([, n]) => n), expect = ['menembus benda padat', 'tatapan sampai', 'di pegangannya'], blind = expect.filter((e) => !caught.some((c) => c.includes(e)));
check(!blind.length, `${expect.length} kesalahan badan tertangkap`, blind.length ? `lolos: ${blind.join(', ')}` : '');
process.exit(bad ? 1 : 0);
