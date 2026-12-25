/** Mesin film akting berdiri sendiri: satu film kartun kecil (badan karet, yang sungguhan diuji test-body) yang seluruhnya disusun dari modul aplikasi, tanpa berkas project mana pun.
 *  Dialog, benda, lari, kuda, lawakan, tiap kesibukan warga di arah mana pun, aturan film, scene Studio, dan jadwal suara. */
import * as T from 'three';
import { JAIL, wagonSurface } from '../src/assets/jailWagon';
import { Fairground } from '../src/assets/fairground';
import { splat } from '../src/assets/slapstick';
import type { Line } from '../src/sim/acting/dialog';
import { CALM, FACES } from '../src/sim/acting/faces';
import type { Human } from '../src/sim/acting/human';
import { arc, betweenHands, flat, grip, head, lasso, munch, snore } from '../src/sim/acting/moves';
import { Oval, pacer, run, runHen, wheel } from '../src/sim/acting/run';
import { soundSchedule } from '../src/sim/acting/schedule';
import { stages } from '../src/sim/acting/show';
import { HorseModel } from '../src/sim/horseModel';
import { StickmanView } from '../src/sim/view';
import * as busy from '../src/studio/acting/activities';
import { Crowd, type Folk, type Spot } from '../src/studio/acting/crowd';
import { bouncyTitle, growBump, stickOnFace } from '../src/studio/acting/gags';
import { filmRules } from '../src/studio/acting/rules';
import { actingScene } from '../src/studio/acting/scene';
import { Stage } from '../src/studio/acting/stage';
import { CAST } from '../src/studio/cast';
import { filmSetSpec, type FilmSetActors } from '../src/studio/filmSets';
import { Wardrobe } from '../src/studio/models';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/* Mata: kelopak atas selalu tergambar kecuali terpejam. Melotot hanya `syok`. */
const wide = Object.entries(FACES).filter(([n, p]) => {
  const f = { ...CALM, ...p }, closed = f.eyeOpen < 0.2 || f.happy > 0.5;
  return !n.startsWith('syok') && (f.eyeRing > 0 || (!closed && Math.min(f.lidL, f.lidR) < 0.25));
}).map(([n]) => n);
check(!wide.length, `${Object.keys(FACES).length} wajah berkelopak`, wide.join(' '));

/* ───────── Film kecil: Rani memanggil Joko, Joko dikejar ayam ───────── */
const LINES: Record<'r_halo' | 'j_tolong' | 'p_roti', Line> = {
  r_halo: { who: 'rani', text: 'Halo, Joko!', at: 0, len: 1, words: [0, 0.5], o: '0369630369630369630369639', r: '0000000000000005555555555' },
  j_tolong: { who: 'joko', text: 'Tolong!', at: 1.2, len: 0.8, words: [0.1], o: '09999999999999999990', r: '00000000000000000000' },
  p_roti: { who: 'penjual', text: 'Roti, roti!', at: 2.2, len: 1, words: [0, 0.5], o: '0099900000099900000000000', r: '0000000000000000000000000' },
};
const stage = new Stage({ id: 'uji_akting', origin: [10, 0, -4], pace: 1.4, lines: LINES, seed: 3, elastic: true }), { show, cue, things } = stage, cart = stage.platform();
const rani = stage.person('rani', { look: 'clara', x: -0.5, z: 0.4, yaw: 0, seed: 2, surface: wagonSurface }), joko = stage.person('joko', { look: 'eli', x: 1.2, z: 0.6, yaw: 0, seed: 5 }), pak = stage.person('pak', { look: 'walt', x: 0, y: JAIL.floor, z: 0, yaw: 90, space: cart.at });
const hen = stage.hen('petok', { x: 3, y: 0, z: 1, yaw: -90, seed: 4 }), kuda = stage.horse('kuda', { coat: 'bay', x: 5, z: 0, yaw: 90 }).idle(0, 200), ring = new Oval(0, 0, 4, 2.6);
const at = { hit: 0, chase: 0 }, pace = pacer(0.2, [[0, 0], [12, 0.006], [70, 0.009]], 140), chase = (t: number) => pace(t - at.chase);
snore(pak, 0, 260, (t) => cue(t, 'dengkur', 0.5));
show.shot('halo', 60, { wait: [[30, show.sec(6)]], cam: [{ f: 0, eye: [0, 1.7, 5.5], at: [0.3, 1.4, 0], mm: 32, via: 'out' }, { f: 60, eye: [0.6, 1.7, 4.6], at: head(joko), mm: 40 }] }, (f) => {
  rani.pose(f(-0.5), { ...flat, x: -0.5, z: 0.4, yaw: 20, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'senang.2', 1, {}, 'cut').gaze(f(-0.5), head(joko), 0.4, 0.1).pose(f(4), { R: [0.3, 0.8, 0.3] }, 4, 'pop').layer('rx', f(8), f(60) - 0.1, (t) => 0.2 * Math.sin(t * 0.6)).look(f(20), 'tawa.1').look(f(36), 'senang.1');
  joko.pose(f(-0.5), { ...flat, x: 1.2, z: 0.6, yaw: -20, hip: 0.95 }, 1, 'cut').look(f(-0.5), 'senang.4', 1, {}, 'cut');
  stage.say(f(6), 'r_halo'); stage.say(f(2), 'p_roti', { gain: 0.4 });
  munch(joko, f(6), f(40), { bite: (t) => cue(t, 'kunyah', 0.4), crumb: (t, p) => stage.bursts.add('corn', t, p, { n: 2, size: 0.01, speed: 0.5 }) });
  things.prop(() => splat(0xffb81f), (t) => (t < f(40) ? betweenHands(joko, t) : null));
  at.hit = f(48);
  stickOnFace(stage, 'joko', at.hit, () => splat(0xfff4e2, 0.1), [0.03, 0.13, 0.15], [-0.7, 0, 0.3]);
  joko.look(at.hit, 'sakit.2').kick(at.hit, 'hp', 14, 6, 5); growBump(stage, 'joko', at.hit + 3, { lift: true }); cart.rock(at.hit, 0.6, 0.3); kuda.startle(at.hit + 2); cue(at.hit, 'gong', 1);
});
show.shot('kejar', 120, { fstop: 8, cam: [{ f: 0, eye: [0, 1.8, 9], at: head(joko), mm: 30 }, { f: 60, eye: (t) => ring.beside(chase(t) - 0.05, joko.headAt(t), 2.2, 3.4, 1.7), at: head(joko), mm: 36 }, { f: 120, mm: 40 }] }, (f) => {
  at.chase = f(0);
  joko.pose(f(-0.5), { ...flat, x: ring.at(0.2)[0], z: ring.at(0.2)[1], y: 0, yaw: 90, hip: 0.86, air: 1, LF: [0.05, -0.8, 0.1], RF: [0.05, -0.8, -0.1] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), null);
  wheel(joko, f(0), f(14));
  run(joko, f(14), f(120) - 0.1, (t) => ring.at(chase(t)), { arms: 'up' }).look(f(20), 'teriak.1').look(f(60), 'takut.1').look(f(90), 'ngeden.2');
  runHen(hen, f(0), f(120) - 0.1, (t) => ring.at(chase(t) - 0.07, 0.2));
  stage.say(f(18), 'j_tolong'); cue(f(14), 'wus', 0.8);
  rani.gaze(f(-0.5), head(joko), 0.5, 2).look(f(10), 'kagum.1').look(f(50), 'takut.2').look(f(90), 'tawa.2');
  const l = lasso(v(-0.5, 2.3, 0.4), f(30), f(70), 3); rani.pin('R', f(30), f(70), l.hand, { stretch: 1.4 }); things.band(f(30), f(70), (t) => rani.part('R', t), (t) => stage.world(l.end(t)));
  grip(rani, f(80), f(110), (t) => v(-0.5, 1.1, 0.8 + 0.1 * Math.sin(t * 0.3)), { in: 4, out: 4 });
});
bouncyTitle(stage, { text: 'UJI', colors: [0xf2483d], side: 0x5b2a1e, size: 0.2, y: 0.2, t0: 3, out: 40 }, (t) => cue(t, 'pop huruf', 0.5));

/* ───────── Warga: tiap kesibukan, sekali menghadap penonton dan sekali diputar ───────── */
const crowd = new Crowd(stage, { focus: [0.3, 1.6, 0], loud: ['gong'], beat: 10 });
let n = 0;
const folk = (scale = 1): Folk => ({ id: `warga_${n++}`, look: scale < 1 ? 'billy' : 'hank', scale, seed: 7 });
type Act = (p: Spot) => Human | Human[];
const round = (p: Spot) => ({ points: [[-3, 0, -1.5], [3, 0, -1.5], [3, 0, 1.5], [-3, 0, 1.5]].map(([x, , z]) => crowd.frame(p)(x, 0, z).toArray() as [number, number, number]) });
const acts: Record<string, Act> = {
  juggler: (p) => busy.juggler(crowd, folk(), p), clapper: (p) => busy.clapper(crowd, folk(), p), banjoPlayer: (p) => busy.banjoPlayer(crowd, folk(), p), dancers: (p) => busy.dancers(crowd, [folk(), folk()], p),
  balloonSeller: (p) => busy.balloonSeller(crowd, folk(), p), reacher: (p) => busy.reacher(crowd, folk(0.7), { ...p, target: crowd.frame(p)(0, 3, 0.6).toArray() }), sweeper: (p) => busy.sweeper(crowd, folk(), p),
  gossip: (p) => busy.gossip(crowd, [{ ...folk(), x: p.x, z: p.z, yaw: (p.yaw ?? 0) + 70 }]), oldFriends: (p) => busy.oldFriends(crowd, [{ ...folk(), ...p }, { ...folk(), ...p }]), hopper: (p) => busy.hopper(crowd, folk(0.7), p), nailer: (p) => busy.nailer(crowd, folk(), p),
  seesawKids: (p) => busy.seesawKids(crowd, [folk(0.7), folk(0.7)], p), launderer: (p) => busy.launderer(crowd, folk(), { ...p, along: p.yaw }), jumpRope: (p) => busy.jumpRope(crowd, [folk(0.7), folk(0.7)], folk(0.7), p), hawker: (p) => busy.hawker(crowd, folk(), p),
  toasting: (p) => busy.toasting(crowd, [{ ...folk(), ...p }]), tosser: (p) => busy.tosser(crowd, folk(), p), hoopRunners: (p) => busy.hoopRunners(crowd, [folk(0.7)], round(p)), henChase: (p) => busy.henChase(crowd, folk(), { id: `ayam_${n}`, ...p }, round(p)),
  ladderCarrier: (p) => busy.ladderCarrier(crowd, folk(), round(p)), greeter: (p) => busy.greeter(crowd, folk(), round(p)), barrelRoller: (p) => busy.barrelRoller(crowd, folk(), p), stiltWalker: (p) => busy.stiltWalker(crowd, folk(0.7), p), tag: (p) => busy.tag(crowd, [folk(0.7), folk(0.7)], p),
  candySeller: (p) => busy.candySeller(crowd, folk(), (t) => { const q = crowd.frame(p)(0.02 * t, 0, 0); return [q.x, q.z]; }, () => (p.yaw ?? 0) + 90),
};
const missing = Object.keys(busy).filter((k) => !(k in acts));
check(!missing.length, `${Object.keys(acts).length} kesibukan warga diuji`, missing.join(' '));
const spots: Spot[] = [{ x: 0, z: 0 }, { x: 9, z: -7, yaw: 90 }], pairs = Object.entries(acts).map(([name, act]) => ({ name, made: spots.map((p) => [act(p)].flat()) }));
stage.dialog.lend('penjual', pairs[0].made[0][0]);
stage.add((set) => { const g = new Fairground(set, stage.origin); g.stall(-3, -5, 10); g.bunting([-4, 3, -4], [4, 3, -4], 0.5); g.laundry(3, 4, -5); g.poles([[-4, -4], [4, -4]]); g.pumpkins([[2, 0.12, -4, 0.14]]); g.flock(3, 0, -20); return (t) => g.update(t); });
stage.open();

/* Kesibukan yang diputar 90 derajat harus sama persis bila dilihat dari depannya: letak kepala dan tangan. */
const turned: string[] = [];
for (const { name, made } of pairs) for (const t of [20, 47, 93]) made[0].forEach((h, i) => (['head', 'L', 'R'] as const).forEach((k) => {
  const a = stage.inSet(h.part(k, t)), b = stage.inSet(made[1][i].part(k, t)), q = crowd.frame(spots[1])(a.x, a.y, a.z);
  // Kaki yang melangkah boleh berbeda sehelai karena jejaknya dicari di lantai.
  if (q.distanceTo(b) > 0.05) turned.push(`${name} ${k} ${q.distanceTo(b).toFixed(2)} m`);
}));
check(!turned.length, 'tiap kesibukan ikut berputar dengan tempatnya', [...new Set(turned)].slice(0, 6).join(', '));

/* ───────── Mulut, jadwal, scene, dan gambar ───────── */
// Halo: rekamannya terbuka penuh di frame film ke-3 dan terkatup di ke-6.
const said = show.film(stage.dialog.voices.find((q) => q.id === 'r_halo')!.t), mouth = (film: number) => { rani.part('head', show.script(said + film)); return rani.params.mouthOpen; };
check(stage.dialog.voices.length === 3 && mouth(9) - mouth(6) > 0.3 && mouth(15) - mouth(12) > 0.3, 'mulut mengikuti rekamannya', `${mouth(9).toFixed(2)} terbuka, ${mouth(6).toFixed(2)} terkatup`);
check(Math.abs(stage.dialog.on(0, 'r_halo', 1) - 0.5 * 24 / 1.4) < 1e-9 && stage.dialog.queue(0, ['r_halo', 4], ['j_tolong', 0]).length === 3, 'akting bisa ditaruh tepat di satu kata');
check(arc(v(0, 0, 0), v(2, 0, 0), 0, 10, 1)(5).distanceTo(v(1, 1, 0)) < 1e-9 && Math.abs(new Oval(0, 0, 3, 3).lap - 6 * Math.PI) < 1e-6, 'lintasan lempar dan putaran');
const plan = soundSchedule(stages.get('uji_akting')!);
check(plan.frames === show.film24 && plan.voices.length === 3 && plan.cues.some((c) => c[1] === 'gong') && Object.keys(plan.track).length === 3 && plan.track.joko.flat().every(Number.isFinite), 'jadwal suara lengkap');
const film = actingScene(stage, { name: 'Uji', actors: { rani: 'Rani', joko: 'Joko', pak: { name: 'Pak', x: 1 } } });
check(film.cinematography.cuts.length === show.takes.length && film.aiStage?.actors.length === 3, 'jadi scene Studio dengan satu kamera per gambar');
const set = filmSetSpec('uji_akting')!.build({ scene: new T.Scene(), root: new T.Group() }), actors = new Map(Object.entries(stage.looks).map(([id, look]) => { const view = new StickmanView(); return [id, { view, wardrobe: new Wardrobe(CAST.find((c) => c.id === look)!, view) }] as const; }));
const cast = { actors, horses: new Map([['kuda', { model: new HorseModel() }]]), locate: () => null } as unknown as FilmSetActors;
for (let f = 0; f < show.film24; f += 9) set.update(f / 24, cast);
const lump = actors.get('joko')!.view.headGroup.children.length;
set.hide();
check(actors.get('joko')!.view.headGroup.children.length < lump, 'panggung digambar sampai habis, yang menempel di kepala dilepas saat ditutup');

for (const [ok, name, detail] of filmRules(stage, { still: ['pak'], crowd: 1 })) check(ok, name, detail);

/* Aturannya benar-benar menangkap yang salah: jatuh melayang, berpindah tempat, patung, melotot lama, dan baris yang tidak terucap. */
const wrong = new Stage({ id: 'uji_salah', pace: 1, lines: LINES, elastic: true }), w = wrong.show;
const tamu = wrong.person('tamu', { look: 'clara', x: 0, z: 0, yaw: 0 }), patung = wrong.person('patung', { look: 'eli', x: 1.4, z: 0, yaw: 0 });
w.shot('salah', 120, { cam: [{ f: 0, eye: [0.6, 1.6, 7], at: [0.6, 1.3, 0], mm: 30 }] }, (f) => {
  tamu.pose(f(-0.5), { ...flat, x: 0, z: 0, y: 2.4 }, 1, 'cut').look(f(-0.5), 'syok.1', 1, {}, 'cut').pose(f(10), { y: 0 }, 60, 'line').pose(f(90), { x: 9 }, 1, 'cut');
  patung.pose(f(-0.5), { ...flat, life: 0, swing: 0 }, 1, 'cut').look(f(-0.5), 'polos.1', 1, {}, 'cut');
});
wrong.open();
const caught = [...filmRules(wrong)].filter(([ok]) => !ok).map(([, name]) => name), expect = ['melotot', 'berpindah tempat', 'melayang', 'terucap', 'kegiatan di latar', 'terlihat bergerak'], blind = expect.filter((e) => !caught.some((c) => c.includes(e)));
check(!blind.length, `${expect.length} kesalahan yang disengaja tertangkap`, blind.length ? `lolos: ${blind.join(', ')}` : '');
process.exit(bad ? 1 : 0);
