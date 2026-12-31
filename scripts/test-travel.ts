/** Berjalan, berlari, dan mengendap dengan animasi prosedural aplikasi di film akting, lalu kamera yang membingkainya: sampai di
 *  tujuan, telapak yang menapak diam, tidak ada frame yang meloncat waktu berangkat, berhenti, berbalik, dan menoleh. npm test travel */
import * as T from 'three';
import { single, over, two } from '../src/sim/acting/framing';
import { Human, type Pose } from '../src/sim/acting/human';
import { breathe, stand } from '../src/sim/acting/idle';
import { flat, head } from '../src/sim/acting/moves';
import type { CamKey } from '../src/sim/acting/show';
import { travel, type TravelOpts } from '../src/sim/acting/travel';
import { DIM } from '../src/sim/dims';
import { filmRules } from '../src/studio/acting/rules';
import { Stage } from '../src/studio/acting/stage';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), DEG = Math.PI / 180;
const body = (p: Pose = {}, scale = 1) => new Human('uji', { x: 0, z: 0, yaw: 0, scale, stride: 3 }).pose(-20, { ...flat, x: 0, z: 0, yaw: 0, ...p }, 1, 'cut');
const turnOf = (a: T.Quaternion, b: T.Quaternion) => (a.angleTo(b) / DEG);
/** Loncatan satu frame terjauh dari satu titik badan: jarak frame itu dikurangi jarak tetangganya, meter. */
const pop = (h: Human, part: 'head' | 'pelvis' | 'L' | 'R', a: number, b: number) => {
  let most = 0, at = 0;
  const p: T.Vector3[] = [];
  for (let t = a; t <= b; t++) p.push(h.part(part, t).clone());
  for (let i = 2; i < p.length - 1; i++) { const d = p[i].distanceTo(p[i - 1]) - Math.max(p[i - 1].distanceTo(p[i - 2]), p[i + 1].distanceTo(p[i])) * 1.6; if (d > most) { most = d; at = a + i; } }
  return { most, at };
};
/** Seberapa jauh telapak yang sedang menapak bergeser dalam satu frame, dan berapa frame kedua kakinya di udara. */
const feet = (h: Human, a: number, b: number, floor = 0) => {
  let slide = 0, air = 0;
  for (let t = a; t < b; t++) {
    const now = (['LF', 'RF'] as const).map((k) => [h.part(k, t).clone(), h.part(k, t + 1).clone()]), low = floor + DIM.ankleH * h.home.scale + 0.006;
    for (const [p, q] of now) if (p.y < low && q.y < low) slide = Math.max(slide, Math.hypot(p.x - q.x, p.z - q.z));
    if (now.every(([p]) => p.y > low + 0.07)) air++;
  }
  return { slide, air };
};

/* ───────── Berputar di tempat, dan berangkat dari posisi rendah ───────── */
for (const turn of [172, 90, 45, -84, -170]) {
  const h = body(), way = travel(h, 0, [], { turn });
  h.prepare(-20, way.to + 20);
  const tall: number[] = [], f = feet(h, 0, way.to + 6), end = ((h.get('yaw', way.to + 4) - turn + 540) % 360) - 180;
  let away = 0;
  for (let t = 0; t <= way.to + 6; t++) { const p = h.part('pelvis', t).clone(); tall.push(p.y); away = Math.max(away, Math.hypot(p.x, p.z)); }
  const dip = Math.max(...tall) - Math.min(...tall), jolt = Math.max(...tall.slice(1).map((y, i) => Math.abs(y - tall[i])));
  check(Math.abs(end) < 1 && dip < 0.02 && jolt < 0.006 && away < 0.1, `berputar ${turn} derajat: menghadap tujuannya, pinggulnya tetap setinggi berdiri`, `turun ${(dip * 100).toFixed(1)} cm, paling cepat ${(jolt * 100).toFixed(1)} cm per frame`);
  check(f.slide < 0.012 && f.air === 0 && way.steps.length >= 2 && way.steps.every((s, i) => !i || s.side !== way.steps[i - 1].side), `berputar ${turn} derajat: kakinya bergantian dan tidak meluncur`, `${way.steps.length} langkah`);
}
{
  // Dari mana pun berangkatnya, sisa jalurnya tidak pernah dilipat ke langkah terakhirnya: badannya tidak lebih cepat dari yang diminta.
  let most = 0, least = Infinity, where = '';
  for (const z of [-0.62, -0.65, -0.68, -0.72, -0.8]) for (const speed of [1.3, 1.36]) {
    const way = travel(new Human('uji', { x: 3.07, z, yaw: 2, scale: 0.95, seed: 9, stride: 3 }), 0, [[1.9, -2.7], [0.2, -3.05], [-1.15, -1.75], [-1.4, -0.37]], { speed, turn: 4 });
    for (let t = 1; t <= way.to; t++) { const d = (way.at(t).distanceTo(way.at(t - 1)) * 24) / speed; if (d > most) { most = d; where = `dari z ${z}, frame ${t}`; } }
    least = Math.min(least, way.arrive);
  }
  check(most < 1.4 && least > 140, 'jalan memutar: tidak ada bagian jalurnya yang dilewati meluncur', `paling cepat ${most.toFixed(2)} kali lajunya, ${where}`);
}
{
  // Sudah merunduk sebelum berangkat: ia tidak boleh berdiri sekejap di frame pertamanya.
  for (const [stance, hip] of [['sneak', 0.87], ['crouch', 0.56]] as const) {
    const h = body({ hip }), way = travel(h, 0, [[0, 2.5]], { stance, speed: 1 });
    h.prepare(-20, way.to + 10);
    const from = h.part('pelvis', -4).y;
    let up = 0;
    for (let t = 0; t < 26; t++) up = Math.max(up, h.part('pelvis', t).y - from);
    check(up < 0.07, `${stance}: berangkat dari badan yang sudah rendah tanpa berdiri dulu`, `naik ${(up * 100).toFixed(1)} cm`);
  }
}

/* ───────── Jalan biasa, mengendap, jongkok, lari ───────── */
{
  const h = body(), way = travel(h, 0, [[0, 3], [2.4, 5]], { speed: 1.3, turn: 90 });
  h.prepare(-20, way.to + 30);
  const end = h.part('pelvis', way.to + 20), off = Math.hypot(end.x - 2.4, end.z - 5), f = feet(h, 2, way.to);
  check(off < 0.05 && Math.abs(h.get('yaw', way.to + 20) - 90) < 4, 'jalan: berhenti di tujuannya dan berputar ke hadap yang diminta', `${(off * 100).toFixed(1)} cm, ${h.get('yaw', way.to + 20).toFixed(0)} derajat`);
  check(f.slide < 0.03 && f.air === 0, 'jalan: telapak yang menapak tidak meluncur', `${(f.slide * 1000).toFixed(0)} mm per frame`);
  const walked = way.steps.filter((q) => q.t < way.arrive);
  check(walked.length > 6 && walked.every((s, i) => !i || s.side !== walked[i - 1].side), 'jalan: langkah kiri dan kanan bergantian', `${walked.length} langkah`);
  const worst = (['head', 'pelvis', 'L', 'R'] as const).map((k) => pop(h, k, -4, way.to + 14)).sort((a, b) => b.most - a.most)[0];
  check(worst.most < 0.02, 'jalan: tidak meloncat waktu berangkat dan berhenti', `${(worst.most * 100).toFixed(1)} cm di frame ${worst.at}`);
}
{
  const tall = (stance: TravelOpts['stance']) => { const h = body(), w = travel(h, 0, [[0, 6]], { stance, speed: 0.9 }); h.prepare(-20, w.to + 20); let y = 0; for (let t = 40; t < 60; t++) y += h.part('head', t).y / 20; return y; };
  const up = tall('stand'), sneak = tall('sneak'), low = tall('crouch');
  check(up - sneak > 0.06 && up - low > 0.22, 'mengendap menekuk lututnya, jongkok jauh lebih rendah', `${((up - sneak) * 100).toFixed(0)} dan ${((up - low) * 100).toFixed(0)} cm`);
}
{
  const h = body({ yaw: 90 }), run = travel(h, 0, [[0, 0], [40, 0]], { speed: 7.2, rolling: true, until: 96 });
  h.prepare(-2, 110);
  const fast = (h.part('pelvis', 90).x - h.part('pelvis', 6).x) / (84 / 24), f = feet(h, 6, 92);
  check(fast > 6.6 && run.speed(48) > 6.6, 'lari: benar-benar kencang sejak frame pertama', `${fast.toFixed(1)} m/dtk`);
  check(f.air > 14 && run.steps.length > 14, 'lari: badannya melayang di antara langkah', `${f.air} dari 86 frame, ${run.steps.length} langkah`);
}

/* ───────── Berbalik dulu baru berangkat, dan rekaman yang disambung ───────── */
{
  const h = body(), back = travel(h, 0, [[0, -3]], { speed: 1.2 });
  h.prepare(-20, back.to + 20);
  let spin = 0;
  for (let t = 0; t < back.to; t++) spin = Math.max(spin, Math.abs(h.get('yaw', t + 1) - h.get('yaw', t)));
  const early = h.part('pelvis', 10), end = h.part('pelvis', back.to + 10);
  check(spin < 15 && Math.hypot(early.x, early.z) < 0.25 && Math.hypot(end.x, end.z + 3) < 0.05, 'tujuan di belakang: berputar di tempat dengan tenang, baru jalan', `${spin.toFixed(0)} derajat per frame paling cepat`);
}
{
  const h = body(), first = travel(h, 0, [[0, 2]], { speed: 1.2, until: 22 }), next = travel(h, 24, [[1.5, 3]], { speed: 1.2 });
  h.prepare(-20, next.to + 20);
  let step = 0;
  for (let t = first.to; t < 28; t++) for (const k of ['LF', 'RF'] as const) step = Math.max(step, h.part(k, t).distanceTo(h.part(k, t + 1)));
  check(step < 0.2, 'rekaman kedua berangkat dari letak kaki rekaman pertama', `${(step * 100).toFixed(0)} cm`);
  let wrong = '';
  try { h.pose(next.from + 6, { x: 9 }, 4, 'soft'); } catch (e) { wrong = (e as Error).message; }
  check(/until/.test(wrong), 'pose badan di tengah rekaman ditolak dengan pesan yang jelas');
}

/* ───────── Menoleh ───────── */
{
  const h = body().gaze(-19, [0.4, 1.5, 4], 0.8, 0.1);
  travel(h, 0, [], { turn: 170, swivel: 200, until: 26 }); travel(h, 26.5, [], { turn: 345, swivel: 200 });
  h.prepare(-20, 80);
  let most = 0, reach = 0;
  for (let t = 1; t < 60; t++) { most = Math.max(most, turnOf(h.facing('head', t), h.facing('head', t - 1))); reach = Math.max(reach, turnOf(h.facing('head', t), h.facing('chest', t))); }
  check(most < 42 && reach < 100, 'badan berputar satu lingkaran: kepalanya menyapu lewat depan, tidak meloncat dari bahu ke bahu', `${most.toFixed(0)} derajat per frame`);
}
{
  const h = body().gaze(0, [-3, 1.5, 3], 0.9, 12).gaze(7, [3, 1.5, 3], 0.9, 12);
  h.prepare(-20, 60);
  let most = 0;
  for (let t = 1; t < 40; t++) most = Math.max(most, turnOf(h.facing('head', t), h.facing('head', t - 1)));
  check(most < 9, 'tatapan yang disela berangkat dari tempat matanya saat itu', `${most.toFixed(1)} derajat per frame`);
}

/* ───────── Satu adegan dari beberapa sudut kamera ───────── */
const stage = new Stage({ id: 'uji_jalan', origin: [4, 0, 2], pace: 1, seed: 9 }), { show } = stage, adi = stage.person('adi', { look: 'farmer_jack', x: 0, z: 0, yaw: 0, stride: 3.2 }), budi = stage.person('budi', { look: 'redrock_captain', x: 1.6, z: 1.6, yaw: -140, stride: 3.2 });
const jam = (n: number) => show.find('jumpa').f(n), wide: CamKey = { f: 0, eye: [0.6, 1.6, 7], at: [0.6, 1.1, 0], mm: 30, via: 'line' };
const close = single(budi, jam, 70, { f: 60, size: 'close', from: 20, mm: 60, x: 0.2 }), shoulder = over(adi, budi, jam, 110, { f: 100 }), both = two(adi, budi, jam, 150, { f: 140 });
show.shot('jumpa', 180, { setups: [{ f: 0, cam: [wide, { f: 60, eye: [0.6, 1.6, 6.8] }] }, { f: 60, cam: [close] }, { f: 100, cam: [shoulder] }, { f: 140, cam: [both] }] }, (f) => {
  adi.pose(f(-0.5), { ...flat, x: 0, z: -1.6, yaw: 0 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(budi), 0.7, 0.1).pin('R', f(130), f(180), (t) => stage.inSet(adi.part('chest', t, [-0.12, 0, 0.3])), { in: 14, out: 0 });
  breathe(adi, f(-12), f(180), {}); breathe(budi, f(-12), f(180), {}); stand(budi, f(4), f(178), { at: [head(adi)], every: 24, amp: 1.4 });
  budi.pose(f(-0.5), { ...flat, x: 1.6, z: 1.6, yaw: -140 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(adi), 0.7, 0.1);
  travel(adi, f(4), [[0.5, 0.3]], { speed: 1.1, turn: 40 });
});
show.shot('sesudah', 40, { cam: [{ f: 0, eye: [0, 1.6, 5], at: [0, 1.2, 0], mm: 35 }] }, (f) => { adi.pose(f(-0.5), { ...flat, x: 0, z: 0, yaw: 0, A: [0.2, -0.95, 0.08] }, 1, 'cut').pose(f(8), { ox: 0.05 }, 20, 'soft'); budi.pose(f(-0.5), { ...flat, x: 1, z: 0, yaw: 0 }, 1, 'cut').pose(f(8), { ox: -0.05 }, 20, 'soft'); });
stage.open();
const spot = (p: T.Vector3, t: number) => { const c = show.camera(t), e = v(...c.eye), d = v(...c.at).sub(e).normalize(), r = new T.Vector3().crossVectors(d, v(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, d), q = p.clone().sub(e), k = c.mm / 12 / q.dot(d); return { x: (q.dot(r) * k) / (16 / 9), y: q.dot(u) * k }; };
check(show.takes.length === 5 && [0, 60, 100, 140, 180].every((f, i) => Math.abs(show.takes[i].from - f) < 1e-6), 'empat sudut jadi empat gambar, aktingnya tetap satu', show.takes.map((k) => k.from).join(' '));
{
  const before = show.camera(59.4), after = show.camera(60), jump = v(...before.eye).distanceTo(v(...after.eye)), face = spot(budi.headAt(70), 70), pair = [adi, budi].map((h) => spot(h.headAt(150), 150)), far = spot(adi.headAt(110), 110), near = spot(budi.headAt(110), 110);
  check(jump > 1 && before.mm === 30 && after.mm === 60, 'kamera tidak meluncur di antara dua sudut', `${jump.toFixed(1)} m`);
  check(Math.abs(face.x - 0.2) < 0.06 && Math.abs(face.y - 0.3) < 0.08, '`single`: mukanya di tempat yang diminta di layar', `${face.x.toFixed(2)} ${face.y.toFixed(2)}`);
  check(pair.every((p) => Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8), '`two`: dua kepala utuh di layar', pair.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' | '));
  check(Math.abs(near.x) < 0.6 && far.x * near.x < 0 && Math.abs(far.x) < 1.5, '`over`: yang di depan di satu sisi, lawan bicaranya di sisi lain', `${far.x.toFixed(2)} dan ${near.x.toFixed(2)}`);
}
{
  const t = show.find('sesudah').f(0), hand = stage.inSet(adi.part('R', t)), rest = stage.inSet(adi.part('R', t + 6));
  check(hand.distanceTo(rest) < 0.05, 'pegangan dari gambar sebelumnya tidak menyeberang potongan', `${(hand.distanceTo(rest) * 100).toFixed(0)} cm`);
}
for (const [ok, name, detail] of filmRules(stage, { crowd: 0 })) if (!ok) check(ok, name, detail);

/* Adegan baru di lantai yang lebih tinggi, langsung berjalan sejak potongannya, sedang rekaman adegan sebelumnya belum habis. */
{
  const s = new Stage({ id: 'uji_lantai', origin: [0, 0, 0], pace: 1, seed: 3 }), h = s.person('dodo', { look: 'farmer_jack', x: 0, z: 0, yaw: 0, stride: 3.2 }), cam = { cam: [{ f: 0, eye: [0, 1.4, 6] as [number, number, number], at: [0, 1.2, 0] as [number, number, number], mm: 35 }] };
  s.show.shot('bawah', 40, cam, (f) => { h.pose(f(-0.5), { ...flat, x: 0, z: 0, yaw: 0 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut'); travel(h, f(4), [[0, 8]], { speed: 1.3 }); });
  s.show.shot('atas', 40, cam, (f) => { h.pose(f(-0.5), { ...flat, x: 5, z: 5, y: 3, yaw: 90 }, 1, 'cut'); travel(h, f(-0.5), [[5, 5], [9, 5]], { speed: 1.3, rolling: true }); });
  s.open();
  const at = (n: number) => s.inSet(h.part('pelvis', s.show.find('atas').f(n)).clone()), a = at(0), b = at(30);
  check(a.y > 3.7 && a.y < 4.2 && b.y > 3.7 && b.x > a.x + 1, 'berjalan sejak potongan: di lantai adegan yang baru', `${a.y.toFixed(2)} dan ${b.y.toFixed(2)} m`);
}

/* Pengawasnya sendiri harus menangkap loncatan satu frame. */
{
  const s = new Stage({ id: 'uji_loncat', origin: [0, 0, 0], pace: 1, seed: 2 }), h = s.person('cici', { look: 'farmer_jack', x: 0, z: 0, yaw: 0, stride: 3.2 });
  s.show.shot('diam', 60, { cam: [{ f: 0, eye: [0, 1.4, 4], at: [0, 1.2, 0], mm: 35 }] }, (f) => { h.pose(f(-0.5), { ...flat, x: 0, z: 0, yaw: 0 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').layer('ox', f(30), f(60) - 0.1, () => 0.06, { in: 0, out: 0 }); });
  s.open();
  const caught = [...filmRules(s, { crowd: 0 })].find(([, name]) => /meloncat satu frame/.test(name))!;
  check(!caught[0] && /cici diam 30/.test(caught[2]), 'aturan film menangkap badan yang meloncat satu frame', caught[2]);
}
process.exit(bad ? 1 : 0);
