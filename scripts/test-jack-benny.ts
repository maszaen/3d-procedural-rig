/** Jack & Benny · The Key: aturan film anak yang bisa diukur tanpa layar. npm test jack-benny
 *  Mata, gerak yang menyambung, latar yang ramai, semua orang bergerak, dan data scene yang cocok dengan kodenya. */
import { readFileSync, statSync } from 'node:fs';
import * as T from 'three';
import '../projects/jack_benny/skrip/kunci/set';
import { extras } from '../projects/jack_benny/skrip/kunci/pasar';
import { cues, people, show } from '../projects/jack_benny/skrip/kunci/panggung';
import type { Human } from '../src/sim/acting/human';
import { CALM, FACES } from '../src/sim/acting/faces';

let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};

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

/* Semua pose berangka wajar, dan tidak ada yang berpindah tempat di tengah shot. */
const where = (h: Human, t: number) => h.part('head', t);
let odd = 0, jump = { m: 0, who: '', t: 0 };
const all = [...Object.values(people), ...extras.map((e) => e.h)];
for (const h of all) {
  let last: T.Vector3 | null = null, shot = '';
  for (let t = 0; t < show.length; t++) {
    if (Math.abs(h.body.ch.x.goal(t)) > 30) { last = null; continue; }
    const p = where(h, t), s = show.shotAt(t).name;
    if (![p.x, p.y, p.z].every(Number.isFinite)) odd++;
    if (last && s === shot) { const m = p.distanceTo(last); if (m > jump.m) jump = { m, who: h.id, t }; }
    last = p; shot = s;
  }
}
check(!odd, `${all.length} orang, semua pose berupa angka`, `${odd} rusak`);
check(jump.m < 1.2, 'tidak ada yang berpindah tempat di tengah shot', `paling jauh ${jump.m.toFixed(2)} m per frame, ${jump.who} ${jump.t}`);

/* Potongan bersih: di frame pertama shot tidak ada tangan atau muka yang masih di pose shot sebelumnya. */
const torn: string[] = [];
for (const s of show.shots) for (const h of Object.values(people)) {
  if (Math.abs(h.body.ch.x.goal(s.from + 1)) > 30) continue;
  const at = [0, 1, 2, 3].map((k) => { const t = s.from + k, p = (['head', 'L', 'R'] as const).map((n) => h.part(n, t)); p.push(p[0].clone().add(new T.Vector3(0, 0, 0.35).applyQuaternion(h.wp.headQ))); return p; });
  at[0].forEach((_, i) => { const m = [0, 1, 2].map((k) => at[k][i].distanceTo(at[k + 1][i])); if (m[0] > 0.35 && m[0] > 3 * Math.max(m[1], m[2], 0.02)) torn.push(`${h.id} di ${s.name}`); });
}
check(!torn.length, 'potongan antar shot bersih', [...new Set(torn)].join(', '));

/* Maju dan mundur hasilnya sama. */
const probe = [37, 411, 905, 1460, 2101, 2890], once = probe.map((t) => where(people.jack, t).toArray().join()), again = [...probe].reverse().map((t) => where(people.jack, t).toArray().join()).reverse();
check(once.join('|') === again.join('|'), 'digeser maju mundur hasilnya sama');

/* Tiap shot: paling sedikit dua warga di latar, dan siapa pun yang terlihat bergerak. */
const eye = new T.Vector3(), fwd = new T.Vector3(), d = new T.Vector3();
const inView = (h: Human, t: number, far: number) => {
  if (Math.abs(h.body.ch.x.goal(t)) > 30) return false;
  const c = show.camera(t); eye.set(...c.eye); fwd.set(...c.at).sub(eye).normalize(); d.copy(h.headAt(t)).sub(eye);
  const deep = d.dot(fwd), side = d.addScaledVector(fwd, -deep).length();
  return deep > 0.5 && deep < far && side < deep * (18 / c.mm) * 1.05;
};
const lonely: string[] = [], frozen: string[] = [];
for (const s of show.shots) {
  const t = s.from + Math.floor(s.len * 0.5), close = s.name === 'kuncinya' || s.name === 'ting';
  if (!close && extras.filter((e) => inView(e.h, t, 34)).length < 2) lonely.push(`${s.name} ${extras.filter((e) => inView(e.h, t, 34)).length}`);
  for (const h of all) {
    if (!inView(h, t, 16) || h === people.walt) continue;
    const a = s.from + 1, b = Math.min(s.from + s.len - 1, a + 30), at: T.Vector3[][] = [];
    for (let q = a; q <= b; q += 3) at.push(['head', 'L', 'R'].map((k) => h.part(k as 'head', q)));
    const move = Math.max(...at.flatMap((r) => r.map((p, i) => p.distanceTo(at[0][i]))));
    if (move < 0.012) frozen.push(`${h.id} di ${s.name}`);
  }
}
check(!lonely.length, 'tiap shot punya dua kegiatan di latar atau lebih', lonely.join(', '));
check(!frozen.length, 'semua orang yang terlihat bergerak', frozen.join(', '));

/* Ekspresi cepat: selang ganti wajah Jack dan Benny. */
for (const h of [people.jack, people.benny]) {
  const l = h.looks.filter(([t]) => t >= 0 && t < show.length).map(([t]) => t), gap = (l[l.length - 1] - l[0]) / l.length / 24;
  check(gap < 0.5, `${h.id} ganti wajah tiap ${gap.toFixed(2)} detik`, `${l.length} kali, ${new Set(h.looks.map(([, n]) => n)).size} wajah berbeda`);
}

/* Saat wajah Jack dan Benny berganti selagi mereka di layar, mukanya terlihat kamera. */
for (const h of [people.jack, people.benny]) {
  let seen = 0, away = 0;
  for (const [t0] of h.looks) {
    const t = Math.round(t0) + 1;
    if (t < 1 || t >= show.length || !inView(h, t, 14)) continue;
    h.part('head', t);
    const at = h.headAt(t), face = new T.Vector3(0, 0, 1).applyQuaternion(h.wp.headQ), c = show.camera(t);
    seen++;
    if (face.dot(eye.set(...c.eye).sub(at).normalize()) < 0.3) away++;
  }
  check(away < seen * 0.12, `${h.id}: ${Math.round(100 - (100 * away) / seen)}% ganti wajah terlihat kamera`, `${away} dari ${seen} membelakangi`);
}

/* Data scene dan suaranya mutakhir. */
const scene = JSON.parse(readFileSync('projects/jack_benny/scenes/jb_01_kunci.json', 'utf8'));
check(scene.duration === show.length, 'panjang scene sama dengan kodenya', `${scene.duration} dan ${show.length} frame`);
check(statSync('projects/jack_benny/media/the-key.mp3').size > 1e6 && cues.length > 400, `${show.shots.length} shot, ${cues.length} bunyi`);
process.exit(bad ? 1 : 0);
