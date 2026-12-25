/** Jack & Benny · Kuncinya!: aturan film anak yang bisa diukur tanpa layar. npm test jack-benny
 *  Mata, gerak yang menyambung, badan yang tidak menembus, jatuh yang berat, kamera, dialog, latar yang ramai, dan data scene. */
import { readFileSync, statSync } from 'node:fs';
import * as T from 'three';
import '../projects/jack_benny/skrip/kunci/set';
import { extras } from '../projects/jack_benny/skrip/kunci/pasar';
import { cues, F, ORIGIN, people, show, surface, voices } from '../projects/jack_benny/skrip/kunci/panggung';
import LINES from '../projects/jack_benny/skrip/kunci/ucapan.json';
import { JAIL } from '../src/assets/jailWagon';
import type { Human } from '../src/sim/acting/human';
import { CALM, FACES } from '../src/sim/acting/faces';
import { evaluateSingleCamera } from '../src/studio/cameraEval';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const away = (h: Human, t: number) => Math.abs(h.body.ch.x.goal(t)) > 30;
/** Titik dunia → ruang tempat tokoh ini berdiri (gerobak yang bergoyang, atau tanah). */
const own = (h: Human, p: T.Vector3, t: number) => p.applyMatrix4(h.space!(t).invert());
/** Pose pembuka gambar berikutnya berlaku setengah frame sebelum potongannya. */
const ends = show.takes.map((k) => { const s = k.shots[k.shots.length - 1]; return s.from + s.len - 0.6; });

/* Mata: kelopak atas selalu tergambar kecuali terpejam. Melotot hanya `syok`, dan sebentar. */
const wide = Object.entries(FACES).filter(([n, p]) => {
  const f = { ...CALM, ...p }, closed = f.eyeOpen < 0.2 || f.happy > 0.5;
  return !n.startsWith('syok') && (f.eyeRing > 0 || (!closed && Math.min(f.lidL, f.lidR) < 0.25));
}).map(([n]) => n);
check(!wide.length, `${Object.keys(FACES).length} wajah berkelopak`, wide.join(' '));
const stare: string[] = [];
for (const h of Object.values(people)) h.looks.sort((a, b) => a[0] - b[0]).forEach(([t, name], i, l) => {
  if (name.startsWith('syok') && !((l[i + 1]?.[0] ?? 1e9) - t <= 10 || show.shotAt(t).from + show.shotAt(t).len - t <= 11)) stare.push(`${h.id} ${Math.round(t)}`);
});
check(!stare.length, 'melotot paling lama sepuluh frame', stare.join(', '));

/* Semua pose berangka wajar, dan tidak ada yang berpindah tempat selama kamera belum dipotong. */
const main = Object.values(people), all = [...main, ...extras.map((e) => e.h)];
let odd = 0, jump = { m: 0, who: '', t: 0 };
for (const h of all) {
  const step = main.includes(h as never) ? 1 : 2;
  let last: T.Vector3 | null = null, take = -1;
  for (let t = 0; t < show.length; t += step) {
    const s = show.shotAt(t).take;
    if (away(h, t) || t > ends[s]) { last = null; continue; }
    const p = h.part('head', t);
    if (![p.x, p.y, p.z].every(Number.isFinite)) odd++;
    if (last && s === take) { const m = p.distanceTo(last) / step; if (m > jump.m) jump = { m, who: h.id, t }; }
    last = p; take = s;
  }
}
check(!odd, `${all.length} orang, semua pose berupa angka`, `${odd} rusak`);
check(jump.m < 1.2, 'tidak ada yang berpindah tempat di tengah gambar', `paling jauh ${jump.m.toFixed(2)} m per frame, ${jump.who} ${jump.t}`);

/* Potongan bersih: di frame pertama gambar baru tidak ada tangan atau muka yang masih di pose sebelumnya. */
const torn: string[] = [];
for (const s of show.shots.filter((q) => !q.join)) for (const h of main) {
  if (away(h, s.from + 1)) continue;
  const at = [0, 1, 2, 3].map((k) => { const t = s.from + k, p = (['head', 'L', 'R'] as const).map((n) => h.part(n, t)); p.push(p[0].clone().add(new T.Vector3(0, 0, 0.35).applyQuaternion(h.wp.headQ))); return p; });
  at[0].forEach((_, i) => { const m = [0, 1, 2].map((k) => at[k][i].distanceTo(at[k + 1][i])); if (m[0] > 0.35 && m[0] > 3 * Math.max(m[1], m[2], 0.02)) torn.push(`${h.id} di ${s.name}`); });
}
check(!torn.length, 'potongan antar gambar bersih', [...new Set(torn)].join(', '));

/* Maju dan mundur hasilnya sama. */
const probe = [37, 411, 905, 1460, 2101, 2890, 4210, 5262, 6420, 7730], place = (t: number) => people.jack.part('head', t).toArray().join(), once = probe.map(place), again = [...probe].reverse().map(place).reverse();
check(once.join('|') === again.join('|'), 'digeser maju mundur hasilnya sama');

/* Badan tidak menembus: kaki di atas pijakannya, dan kepala tidak lewat jeruji belakang selagi badannya di dalam kandang. */
const sunk: string[] = [], pierced: string[] = [];
for (const h of main) {
  if (h === people.walt) continue;
  const s = h.home.scale;
  for (let t = 0; t < show.length; t++) {
    if (away(h, t)) continue;
    const hip = own(h, h.part('pelvis', t), t), foot = (['LF', 'RF'] as const).map((k) => own(h, h.part(k, t), t));
    if (foot.some((p) => p.y < surface(p.x, p.z, h.get('y', t)) - 0.02)) sunk.push(`${h.id} ${show.shotAt(t).name} ${t}`);
    const head = own(h, h.part('head', t), t), inside = Math.abs(hip.z) < JAIL.side && hip.x > JAIL.back + 0.25 && hip.x < JAIL.front && hip.y > F;
    if (inside && head.x < JAIL.back + 0.02 * s) pierced.push(`${h.id} ${show.shotAt(t).name} ${t}`);
  }
}
check(!sunk.length, 'tidak ada kaki di bawah lantai, tanah, atau anak tangga', sunk.slice(0, 5).join(', '));
check(!pierced.length, 'tidak ada kepala yang menembus jeruji belakang', pierced.slice(0, 5).join(', '));

/* Jatuh bebas terasa berat: tinggi lebih dari 60 cm selesai secepat gravitasi sungguhan. Duduk pelan dan jongkok bukan jatuh. */
const CALM_DOWN = new Set(['lega', 'lempar pai', 'ide karet', 'terkepung']), floaty: string[] = [];
let falls = 0;
for (const h of main) {
  if (h === people.walt) continue;
  let top = NaN, from = 0, prev = NaN;
  for (let t = 0; t <= show.length; t += 0.5) {
    const y = t < show.length && !away(h, t) ? own(h, h.part('pelvis', t), t).y : NaN;
    if (y < prev - 1e-4 && prev - y < 0.6) { if (Number.isNaN(top)) { top = prev; from = t - 0.5; } } else {
      const drop = top - prev, sec = (show.film(t - 0.5) - show.film(from)) / 24;
      if (drop > 0.6 && !CALM_DOWN.has(show.shotAt(from).name)) { falls++; if ((2 * drop) / sec ** 2 < 6) floaty.push(`${h.id} ${show.shotAt(from).name} ${((2 * drop) / sec ** 2).toFixed(1)} m/dtk2`); }
      top = NaN;
    }
    prev = y;
  }
}
check(falls > 5 && !floaty.length, `${falls} jatuh, tidak ada yang melayang`, floaty.join(', '));

/* Kamera: gambar panjang yang berputar dan zoom, bukan potongan pendek. Kamera Studio mengikuti naskahnya sampai frame terakhir. */
const scene = JSON.parse(readFileSync('projects/jack_benny/scenes/jb_01_kunci.json', 'utf8')), { cuts, cameras } = scene.cinematography, perCut = show.film24 / 24 / cuts.length;
check(cuts.length === show.takes.length && perCut > 15, `${cuts.length} gambar untuk ${show.shots.length} adegan`, `rata-rata ${perCut.toFixed(0)} detik tanpa potongan`);
let drift = { m: 0, f: 0 }, tail = { m: 0, f: 0 };
cuts.forEach((c: { frame: number; cameraId: string }, i: number) => {
  const cam = { ...cameras.find((q: { id: string }) => q.id === c.cameraId), shake: 0 }, to = cuts[i + 1]?.frame ?? scene.duration;
  for (let f = c.frame; f < to; f++) {
    const e = evaluateSingleCamera(cam, f, '16:9'), k = show.camera(show.script(f), i), m = Math.hypot(...e.eye.map((v: number, j: number) => v - ORIGIN[j] - k.eye[j]));
    if (m > drift.m) drift = { m, f };
    if (f === to - 1 && m > tail.m) tail = { m, f };
  }
});
check(drift.m < 0.9 && tail.m < 0.3, 'kamera Studio mengikuti naskahnya', `paling jauh ${(drift.m * 100).toFixed(0)} cm di frame ${drift.f}, di ujung gambar ${(tail.m * 100).toFixed(0)} cm`);

/* Dialog: tiap baris terucap, dan satu orang tidak bicara dua kalimat sekaligus (ekor rekaman yang hening sampai 0,4 detik). */
const book = LINES as Record<string, { who: string; len: number }>, MOUTHS = new Set(['w_kikik', 'c_kikik', 'b_nyam']), said = new Set(voices.map((q) => q.id as string)), silent = Object.keys(book).filter((id) => !said.has(id) && !MOUTHS.has(id)), twice: string[] = [];
const spoken = voices.map((q) => ({ id: q.id as string, who: book[q.id].who, a: show.film(q.t) / 24, b: show.film(q.t) / 24 + book[q.id].len })).sort((a, b) => a.a - b.a);
spoken.forEach((q, i) => { const n = spoken.slice(i + 1).find((r) => r.who === q.who); if (n && n.a < q.b - 0.42) twice.push(`${q.id} dan ${n.id}`); });
check(voices.length > 150 && !silent.length, `${voices.length} ucapan`, silent.join(' '));
check(!twice.length, 'tidak ada yang menyela dirinya sendiri', twice.join(', '));

/* Tiap adegan: paling sedikit dua warga di latar, dan siapa pun yang terlihat bergerak. */
const eye = new T.Vector3(), fwd = new T.Vector3(), d = new T.Vector3();
const inView = (h: Human, t: number, far: number) => {
  if (away(h, t)) return false;
  const c = show.camera(t); eye.set(...c.eye); fwd.set(...c.at).sub(eye).normalize(); d.copy(h.headAt(t)).sub(eye);
  const deep = d.dot(fwd), side = d.addScaledVector(fwd, -deep).length();
  return deep > 0.5 && deep < far && side < deep * (18 / c.mm) * 1.05;
};
const lonely: string[] = [], frozen: string[] = [];
for (const s of show.shots) {
  const crowd = Math.max(...[0.15, 0.35, 0.55, 0.75, 0.92].map((u) => extras.filter((e) => inView(e.h, s.from + s.len * u, 34)).length));
  if (crowd < 2) lonely.push(`${s.name} ${crowd}`);
  for (const h of all) {
    if (!inView(h, s.from + Math.floor(s.len * 0.5), 16) || h === people.walt) continue;
    const a = s.from + 1, b = Math.min(s.from + s.len - 1, a + 40), at: T.Vector3[][] = [];
    for (let q = a; q <= b; q += 3) at.push(['head', 'L', 'R'].map((k) => h.part(k as 'head', q)));
    if (Math.max(...at.flatMap((r) => r.map((p, i) => p.distanceTo(at[0][i])))) < 0.012) frozen.push(`${h.id} di ${s.name}`);
  }
}
check(!lonely.length, 'tiap adegan punya dua kegiatan di latar atau lebih', lonely.join(', '));
check(!frozen.length, 'semua orang yang terlihat bergerak', frozen.join(', '));

/* Ekspresi: selang ganti wajah Jack dan Benny, detik film, dan mukanya terlihat saat berganti. */
for (const h of [people.jack, people.benny]) {
  const l = h.looks.filter(([t]) => t >= 0 && t < show.length).map(([t]) => show.film(t)), gap = (l[l.length - 1] - l[0]) / l.length / 24;
  check(gap < 1.1, `${h.id} ganti wajah tiap ${gap.toFixed(2)} detik`, `${l.length} kali, ${new Set(h.looks.map(([, n]) => n)).size} wajah berbeda`);
  let seen = 0, back = 0;
  for (const [t0] of h.looks) {
    const t = Math.round(t0) + 1;
    if (t < 1 || t >= show.length || !inView(h, t, 14)) continue;
    h.part('head', t);
    const at = h.headAt(t), face = new T.Vector3(0, 0, 1).applyQuaternion(h.wp.headQ), c = show.camera(t);
    seen++;
    if (face.dot(eye.set(...c.eye).sub(at).normalize()) < 0.25) back++;
  }
  check(back < seen * 0.14, `${h.id}: ${Math.round(100 - (100 * back) / seen)}% ganti wajah terlihat kamera`, `${back} dari ${seen} membelakangi`);
}

/* Data scene dan suaranya mutakhir. */
check(scene.duration === show.film24, 'panjang scene sama dengan kodenya', `${scene.duration} dan ${show.film24} frame`);
check(statSync('projects/jack_benny/media/the-key.mp3').size / (192000 / 8) > show.film24 / 24 - 2 && cues.length > 600, `${show.shots.length} adegan, ${cues.length} bunyi, suara sepanjang film`);
process.exit(bad ? 1 : 0);
