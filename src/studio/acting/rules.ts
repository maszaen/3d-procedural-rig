/**
 * Aturan film akting yang bisa diukur tanpa layar: gerak yang menyambung, badan yang tidak tenggelam, jatuh yang berat, dialog,
 * latar yang ramai, dan wajah yang hidup. Berlaku untuk film mana pun yang memakai `Stage`:
 *
 *   for (const [ok, name, detail] of filmRules(stage, { still: ['walt'], calm: ['duduk'] })) check(ok, name, detail);
 */
import * as T from 'three';
import type { Human } from '../../sim/acting/human';
import type { Stage } from './stage';

export interface RuleOpts<Id extends string = string> {
  /** Yang tidur atau duduk sepanjang film: pijakan, jatuh, dan geraknya tidak diukur. */
  still?: string[];
  /** Adegan yang turunnya memang pelan, misalnya merosot duduk. */
  calm?: string[];
  /** Ucapan yang dipasang lewat bunyi, bukan `say`: cekikik, gumam. */
  aside?: Id[];
  /** Tokoh utama: wajahnya harus sering berganti dan terlihat kamera. */
  heroes?: string[];
  /** Warga paling sedikit di latar tiap adegan. */
  crowd?: number;
}
export type Verdict = [ok: boolean, name: string, detail: string];

const AWAY = 30, some = (l: string[]) => [...new Set(l)].slice(0, 6).join(', ');

export function* filmRules<Id extends string>(stage: Stage<Id>, o: RuleOpts<Id> = {}): Generator<Verdict> {
  const { show, dialog } = stage, main = Object.values(stage.people), all = [...main, ...stage.extras.map((e) => e.h)], still = new Set(o.still), sec = (t: number) => show.film(t) / 24;
  const away = (h: Human, t: number) => Math.abs(h.body.ch.x.goal(t)) > AWAY;
  /** Titik dunia → ruang tempat tokoh ini berdiri (gerobak yang bergoyang, atau tanah). */
  const own = (h: Human, p: T.Vector3, t: number) => (h.space ? p.applyMatrix4(h.space(t).clone().invert()) : p);
  /** Pose pembuka gambar berikutnya berlaku setengah frame sebelum potongannya. */
  const ends = show.takes.map((k) => { const s = k.shots[k.shots.length - 1]; return s.from + s.len - 0.6; });

  /* Mata melotot hanya sebentar. */
  const stare = main.flatMap((h) => [...h.looks].sort((a, b) => a[0] - b[0]).filter(([t, name], i, l) => name.startsWith('syok') && !((l[i + 1]?.[0] ?? 1e9) - t <= 10 || show.shotAt(t).from + show.shotAt(t).len - t <= 11)).map(([t]) => `${h.id} ${Math.round(t)}`));
  yield [!stare.length, 'melotot paling lama sepuluh frame', some(stare)];

  /* Semua pose berangka wajar, dan tidak ada yang berpindah tempat selama kamera belum dipotong. */
  let odd = 0, jump = { m: 0, who: '', t: 0 };
  for (const h of all) {
    const step = stage.people[h.id] === h ? 1 : 2;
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
  yield [!odd, `${all.length} orang, semua pose berupa angka`, `${odd} rusak`];
  yield [jump.m < 1.2, 'tidak ada yang berpindah tempat di tengah gambar', `paling jauh ${jump.m.toFixed(2)} m per frame${jump.who ? `, ${jump.who} ${jump.t}` : ''}`];

  /* Potongan bersih: di frame pertama gambar baru tidak ada tangan atau muka yang masih di pose sebelumnya. */
  const torn: string[] = [];
  for (const s of show.shots.filter((q) => !q.join)) for (const h of main) {
    if (away(h, s.from + 1)) continue;
    const at = [0, 1, 2, 3].map((k) => { const p = (['head', 'L', 'R'] as const).map((n) => h.part(n, s.from + k)); p.push(p[0].clone().add(new T.Vector3(0, 0, 0.35).applyQuaternion(h.wp.headQ))); return p; });
    at[0].forEach((_, i) => { const m = [0, 1, 2].map((k) => at[k][i].distanceTo(at[k + 1][i])); if (m[0] > 0.35 && m[0] > 3 * Math.max(m[1], m[2], 0.02)) torn.push(`${h.id} di ${s.name}`); });
  }
  yield [!torn.length, 'potongan antar gambar bersih', some(torn)];

  /* Maju dan mundur hasilnya sama. */
  if (main.length) {
    const probe = Array.from({ length: 10 }, (_, i) => show.length * (0.05 + 0.094 * i)), place = (t: number) => main[0].part('head', t).toArray().join(), once = probe.map(place), again = [...probe].reverse().map(place).reverse();
    yield [once.join('|') === again.join('|'), 'digeser maju mundur hasilnya sama', ''];
  }

  /* Kaki di atas pijakannya. */
  const sunk: string[] = [];
  for (const h of main) for (let t = 0; t < show.length && !still.has(h.id); t++) {
    if (away(h, t)) continue;
    const base = h.get('y', t);
    for (const k of ['LF', 'RF'] as const) { const p = own(h, h.part(k, t), t); if (p.y < (h.surface?.(p.x, p.z, base) ?? 0) - 0.02) sunk.push(`${h.id} ${show.shotAt(t).name} ${t}`); }
  }
  yield [!sunk.length, 'tidak ada kaki di bawah pijakannya', some(sunk)];

  /* Jatuh bebas terasa berat: tinggi lebih dari 60 cm selesai secepat gravitasi sungguhan. */
  const calm = new Set(o.calm), floaty: string[] = [];
  let falls = 0;
  for (const h of main) {
    if (still.has(h.id)) continue;
    let top = NaN, from = 0, prev = NaN;
    for (let t = 0; t <= show.length; t += 0.5) {
      const y = t < show.length && !away(h, t) ? own(h, h.part('pelvis', t), t).y : NaN;
      if (y < prev - 1e-4 && prev - y < 0.6) { if (Number.isNaN(top)) { top = prev; from = t - 0.5; } } else {
        const drop = top - prev, g = (2 * drop) / (sec(t - 0.5) - sec(from)) ** 2;
        if (drop > 0.6 && !calm.has(show.shotAt(from).name)) { falls++; if (g < 6) floaty.push(`${h.id} ${show.shotAt(from).name} ${g.toFixed(1)} m/dtk2`); }
        top = NaN;
      }
      prev = y;
    }
  }
  yield [!floaty.length, `${falls} jatuh, tidak ada yang melayang`, some(floaty)];

  /* Dialog: tiap baris terucap, dan satu orang tidak bicara dua kalimat sekaligus (ekor rekaman yang hening sampai 0,4 detik). */
  const { book, voices } = dialog, ids = Object.keys(book) as Id[];
  if (ids.length) {
    const said = new Set(voices.map((q) => q.id)), silent = ids.filter((id) => !said.has(id) && !o.aside?.includes(id)), twice: string[] = [];
    const spoken = voices.map((q) => ({ id: q.id, who: q.who, a: sec(q.t), b: sec(q.t) + book[q.id].len })).sort((a, b) => a.a - b.a);
    spoken.forEach((q, i) => { const n = spoken.slice(i + 1).find((r) => r.who === q.who); if (n && n.a < q.b - 0.42) twice.push(`${q.id} dan ${n.id}`); });
    yield [!silent.length, `${voices.length} ucapan, semua baris naskah terucap`, some(silent)];
    yield [!twice.length, 'tidak ada yang menyela dirinya sendiri', some(twice)];
  }

  /* Tiap adegan: warga di latar, dan siapa pun yang terlihat bergerak. */
  const eye = new T.Vector3(), fwd = new T.Vector3(), d = new T.Vector3();
  const inView = (h: Human, t: number, far: number) => {
    if (away(h, t)) return false;
    const c = show.camera(t);
    eye.set(...c.eye); fwd.set(...c.at).sub(eye).normalize(); d.copy(h.headAt(t)).sub(eye);
    const deep = d.dot(fwd), side = d.addScaledVector(fwd, -deep).length();
    return deep > 0.5 && deep < far && side < deep * (18 / c.mm) * 1.05;
  };
  const least = o.crowd ?? 2, lonely: string[] = [], frozen: string[] = [];
  for (const s of show.shots) {
    const crowd = Math.max(...[0.15, 0.35, 0.55, 0.75, 0.92].map((u) => stage.extras.filter((e) => inView(e.h, s.from + s.len * u, 34)).length));
    if (crowd < least) lonely.push(`${s.name} ${crowd}`);
    for (const h of all) {
      if (still.has(h.id) || !inView(h, s.from + Math.floor(s.len * 0.5), 16)) continue;
      const a = s.from + 1, b = Math.min(s.from + s.len - 1, a + 40), at: T.Vector3[][] = [];
      for (let q = a; q <= b; q += 3) at.push((['head', 'L', 'R'] as const).map((k) => h.part(k, q)));
      if (Math.max(...at.flatMap((r) => r.map((p, i) => p.distanceTo(at[0][i])))) < 0.012) frozen.push(`${h.id} di ${s.name}`);
    }
  }
  yield [!lonely.length, `tiap adegan punya ${least} kegiatan di latar atau lebih`, some(lonely)];
  yield [!frozen.length, 'semua orang yang terlihat bergerak', some(frozen)];

  /* Ekspresi: selang ganti wajah tokoh utama, dan mukanya terlihat saat berganti. */
  for (const id of o.heroes ?? []) {
    const h = stage.people[id], l = h.looks.filter(([t]) => t >= 0 && t < show.length).map(([t]) => sec(t)), gap = (l[l.length - 1] - l[0]) / l.length;
    yield [gap < 1.1, `${id} ganti wajah tiap ${gap.toFixed(2)} detik`, `${l.length} kali, ${new Set(h.looks.map(([, n]) => n)).size} wajah berbeda`];
    let seen = 0, back = 0;
    for (const [t0] of h.looks) {
      const t = Math.round(t0) + 1;
      if (t < 1 || t >= show.length || !inView(h, t, 14)) continue;
      h.part('head', t);
      const at = h.headAt(t), face = new T.Vector3(0, 0, 1).applyQuaternion(h.wp.headQ);
      seen++;
      if (face.dot(eye.set(...show.camera(t).eye).sub(at).normalize()) < 0.25) back++;
    }
    yield [back < seen * 0.14, `${id}: ${Math.round(100 - (100 * back) / Math.max(1, seen))}% ganti wajah terlihat kamera`, `${back} dari ${seen} membelakangi`];
  }
}
