/**
 * Aturan film akting yang bisa diukur tanpa layar: gerak yang menyambung, badan yang tidak tenggelam, jatuh yang berat, dialog,
 * latar yang ramai, dan wajah yang hidup. Berlaku untuk film mana pun yang memakai `Stage`:
 *
 *   for (const [ok, name, detail] of filmRules(stage, { still: ['walt'], calm: ['duduk'] })) check(ok, name, detail);
 */
import * as T from 'three';
import { depth } from '../../sim/acting/anatomy';
import type { Human } from '../../sim/acting/human';
import { DIM } from '../../sim/dims';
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
  /** Adegan yang menyambung adegan sebelumnya di tempat dan saat yang sama: tidak ada yang boleh pindah di antaranya. */
  joined?: string[];
  /** Hanya adegan ini yang diukur geraknya, atau dari satu adegan sampai adegan lain (`'gigit..mati'`), supaya film panjang bisa dibagi ke beberapa proses. Dialog, warga, dan wajah tetap dihitung sepanjang film. */
  only?: string;
  /** Semua orang ada di tempatnya sepanjang film, juga yang tidak sedang disorot: yang di luar gambar atau setinggi titik tidak diukur. Fungsinya menolak yang tertutup sesuatu, misalnya muka air. */
  seenOnly?: boolean | ((id: string, t: number) => boolean);
  /** Badannya sedang tidak bertumpu: tergantung, jatuh, berenang. Pijakan, jatuh, dan perpindahannya diuji sendiri oleh filmnya, dan tarikan airnya boleh menggeser tangannya sedikit. */
  free?: (id: string, t: number) => boolean;
  /** Tanahnya naik turun (gua, lereng, tangga): tinggi badannya diukur dari `surface` di bawahnya, jadi berjalan menurun tidak dikira jatuh. */
  hilly?: boolean;
  /** Gerak pusat massa yang diukur dari referensi eksternal. Uji loncatan kepala relatif terhadap lintasan itu. */
  referencePosition?: (id: string, t: number) => T.Vector3 | undefined;
}
export type Verdict = [ok: boolean, name: string, detail: string];

/** Berapa contoh yang ditulis tiap aturan. RIGMO_RINCI=60 menulis semuanya. */
const SHOWN = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.RIGMO_RINCI ?? 6);
const AWAY = 30, some = (l: string[]) => [...new Set(l)].slice(0, SHOWN).join(', ');

/**
 * Semua orang berdiri di tanah map yang sebenarnya, bukan cuma di lantai yang ditulis film. Dengan ini orang yang melayang atau terbenam
 * karena mapnya berubah langsung ketahuan. `ground` = tinggi tanah di titik dunia, dicari dari ketinggian `y` (`buildSpecTerrain(map).heightAt`).
 * `aloft` = yang memang berdiri di atas benda milik film: orangnya (`jack`), atau seluruh adegannya (`@rumah`).
 */
export function groundRule<Id extends string>(stage: Stage<Id>, ground: (x: number, z: number, y: number) => number, aloft: string[] = []): Verdict {
  const { show } = stage, off = new Map<string, number>(), up = new Set(aloft), people = [...Object.values(stage.people), ...stage.extras.map((e) => e.h)];
  for (const h of people) for (let t = 3; t < show.length; t += 12) {
    const name = show.shotAt(t).name;
    if (up.has(h.id) || up.has(`@${name}`) || (stage.far === undefined ? Math.abs(h.body.ch.x.goal(t)) > AWAY : stage.parked(h, t))) continue;
    const x = h.get('x', t), z = h.get('z', t), y = h.get('y', t), p = stage.world(new T.Vector3(x, Math.max(y, h.surface?.(x, z, y) ?? -Infinity), z)), gap = p.y - ground(p.x, p.z, p.y + 0.35), k = `${h.id} ${name}`;
    if (Math.abs(gap) > Math.max(0.3, Math.abs(off.get(k) ?? 0))) off.set(k, gap);
  }
  const worst = [...off].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  return [!off.size, 'semua orang napak di tanah map', worst.map(([k, m]) => `${k} (${m > 0 ? 'melayang' : 'terbenam'} ${Math.abs(m).toFixed(2)} m)`).join(', ')];
}

export function* filmRules<Id extends string>(stage: Stage<Id>, o: RuleOpts<Id> = {}): Generator<Verdict> {
  const { show, dialog } = stage, main = Object.values(stage.people), all = [...main, ...stage.extras.map((e) => e.h)], still = new Set(o.still), sec = (t: number) => show.film(t) / 24;
  const span = o.only?.split('..').map((n) => show.find(n)), A = span?.[0].from ?? 0, last = span?.[span.length - 1], B = last ? last.from + last.len : show.length, mine = (t: number) => t >= A && t < B;
  const away = (h: Human, t: number) => (stage.far === undefined ? Math.abs(h.body.ch.x.goal(t)) > AWAY : stage.parked(h, t));
  /** Titik ini ada di dalam gambar pada saat itu. */
  const lens = { eye: new T.Vector3(), fwd: new T.Vector3(), side: new T.Vector3(), up: new T.Vector3() };
  const onScreen = (p: T.Vector3, t: number) => {
    const { eye, fwd, side, up } = lens, c = show.camera(t), k = c.mm / 12;
    eye.set(...c.eye); fwd.set(...c.at).sub(eye).normalize(); side.crossVectors(fwd, up.set(0, 1, 0)).normalize(); up.crossVectors(side, fwd);
    const d = p.clone().sub(eye), deep = d.dot(fwd);
    return deep > 0.05 && Math.abs(d.dot(side) * k) < deep * 1.9 && Math.abs(d.dot(up) * k) < deep * 1.1;
  };
  const seen = (p: T.Vector3, t: number) => !o.seenOnly || onScreen(stage.inSet(p.clone()), t);
  const free = (h: Human, t: number) => o.free?.(h.id, t) ?? false;
  const off = (h: Human, t: number) => {
    if (away(h, t)) return true;
    if (!o.seenOnly) return false;
    if (typeof o.seenOnly === 'function' && !o.seenOnly(h.id, t)) return true;
    const c = show.camera(t), deep = stage.inSet(h.part('head', t).clone()).distanceTo(lens.eye.set(...c.eye));
    return (1.7 * c.mm) / 12 / deep < 0.1 || !(['head', 'pelvis', 'L', 'R', 'LF', 'RF'] as const).some((k) => seen(h.part(k, t), t));
  };
  /** Titik dunia → ruang tempat tokoh ini berdiri (gerobak yang bergoyang, atau tanah). */
  const own = (h: Human, p: T.Vector3, t: number) => (h.space ? p.applyMatrix4(h.space(t).clone().invert()) : p);
  /** Pose pembuka gambar berikutnya berlaku setengah frame sebelum potongannya. */
  const ends = show.takes.map((_, i) => (show.takes[i + 1]?.from ?? show.length) - 0.6);

  /* Mata melotot hanya sebentar. */
  const stare = main.flatMap((h) => [...h.looks].sort((a, b) => a[0] - b[0]).filter(([t, name], i, l) => name.startsWith('syok') && !((l[i + 1]?.[0] ?? 1e9) - t <= 10 || show.shotAt(t).from + show.shotAt(t).len - t <= 11)).map(([t]) => `${h.id} ${Math.round(t)}`));
  yield [!stare.length, 'melotot paling lama sepuluh frame', some(stare)];

  /* Semua pose berangka wajar, dan tidak ada yang berpindah tempat selama kamera belum dipotong. */
  let odd = 0, jump = { m: 0, who: '', t: 0 };
  const leapt: string[] = [];
  for (const h of all) {
    const step = stage.people[h.id] === h ? 1 : 2;
    let last: T.Vector3 | null = null, take = -1;
    for (let t = A; t < B; t += step) {
      const s = show.takeAt(t);
      if (off(h, t) || t > ends[s]) { last = null; continue; }
      const p = h.part('head', t);
      if (![p.x, p.y, p.z].every(Number.isFinite)) odd++;
      if (last && s === take) {
        const m = p.distanceTo(last) / step, limit = h.elastic ? 1.2 : 0.42;
        if (m > jump.m) jump = { m, who: h.id, t };
        if (m > limit && !free(h, t)) {
          const a = o.referencePosition?.(h.id, t - step), b = o.referencePosition?.(h.id, t);
          if (!a || !b || p.clone().sub(last).sub(b).add(a).length() > limit * step)
            leapt.push(`${h.id} ${show.shotAt(t).name} ${Math.round(t - show.shotAt(t).from)}`);
        }
      }
      last = p; take = s;
    }
  }
  // Kamera berpindah, orangnya tidak: di potongan tiap orang ada tepat di tempat yang dicapai langkahnya.
  const moved: string[] = [], joined = new Set(o.joined);
  if (!stage.elastic) for (const take of show.takes.filter((q) => mine(q.from))) {
    const s = show.shotAt(take.from + 0.1);
    if (!take.inside && !joined.has(s.name)) continue;
    for (const h of all) {
      if (off(h, take.from - 2) || off(h, take.from + 1)) continue;
      const a = h.part('head', take.from - 2.6), b = h.part('head', take.from - 1.6), c = h.part('head', take.from + 0.6), gone = c.distanceTo(b.clone().add(b.clone().sub(a).multiplyScalar(2.2)));
      if (gone > 0.3) moved.push(`${h.id} di ${s.name} ${take.setup?.name ?? ''} (${gone.toFixed(1)} m)`);
    }
  }
  if (!stage.elastic) yield [!moved.length, 'tidak ada yang dipindah saat kamera berpindah', some(moved)];
  yield [!odd, `${all.length} orang, semua pose berupa angka`, `${odd} rusak`];
  yield [!leapt.length, 'tidak ada yang berpindah tempat di tengah gambar', `paling jauh ${jump.m.toFixed(2)} m per frame${jump.who ? `, ${jump.who} ${jump.t}` : ''}${leapt.length ? `: ${some(leapt)}` : ''}`];

  /* Potongan bersih: di frame pertama gambar baru tidak ada tangan atau muka yang masih di pose sebelumnya. */
  const torn: string[] = [];
  for (const s of show.shots.filter((q) => !q.join && mine(q.from))) for (const h of main) {
    if (away(h, s.from + 1)) continue;
    const at = [0, 1, 2, 3].map((k) => { const p = (['head', 'L', 'R'] as const).map((n) => h.part(n, s.from + k)); p.push(p[0].clone().add(new T.Vector3(0, 0, 0.35).applyQuaternion(h.facing('head', s.from + k)))); return p; });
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
  for (const h of main) for (let t = A; t < B && !still.has(h.id); t++) {
    if (off(h, t) || free(h, t)) continue;
    const base = h.get('y', t);
    for (const k of ['LF', 'RF'] as const) { const q = h.part(k, t), p = own(h, q.clone(), t); if (seen(q, t) && p.y < (h.surface?.(p.x, p.z, base) ?? Math.min(0, base)) - 0.02) sunk.push(`${h.id} ${show.shotAt(t).name} ${t}`); }
  }
  yield [!sunk.length, 'tidak ada kaki di bawah pijakannya', some(sunk)];

  /* Jatuh bebas terasa berat: tinggi lebih dari 60 cm selesai secepat gravitasi sungguhan. */
  const calm = new Set(o.calm), floaty: string[] = [];
  let falls = 0;
  for (const h of main) {
    if (still.has(h.id)) continue;
    let top = NaN, from = 0, prev = NaN;
    for (let t = A; t <= B; t += 0.5) {
      const p = t < B && !away(h, t) ? own(h, h.part('pelvis', t), t) : null, y = p ? p.y - (o.hilly && h.surface ? h.surface(p.x, p.z, h.get('y', t)) : 0) : NaN;
      if (y < prev - 1e-4 && prev - y < 0.6) { if (Number.isNaN(top)) { top = prev; from = t - 0.5; } } else {
        const drop = top - prev, g = (2 * drop) / (sec(t - 0.5) - sec(from)) ** 2;
        if (drop > 0.6 && !calm.has(show.shotAt(from).name) && !free(h, from) && !off(h, from)) { falls++; if (g < 6) floaty.push(`${h.id} ${show.shotAt(from).name} ${g.toFixed(1)} m/dtk2`); }
        top = NaN;
      }
      prev = y;
    }
  }
  yield [!floaty.length, `${falls} jatuh, tidak ada yang melayang`, some(floaty)];

  /* Badan sungguhan: tidak menembus benda padat dan kepalanya sendiri, tatapannya sampai, tangannya benar-benar memegang. */
  const real = all.filter((h) => !h.elastic);
  if (real.length) {
    const through = new Map<string, number>(), blind = new Map<string, number>(), loose = new Map<string, number>(), snapped: string[] = [], put = (m: Map<string, number>, k: string, v: number) => { if (v > (m.get(k) ?? 0)) m.set(k, v); };
    for (const h of real) {
      const step = stage.people[h.id] === h ? 1 : 3;
      let old: T.Vector3[] | null = null, take = -1;
      for (let t = A; t < B; t += step) {
        const s = show.shotAt(t), at = `${h.id} ${s.name} ${Math.round(t - s.from)}`, gone = show.takeAt(t);
        if (off(h, t) || t > ends[gone]) { old = null; continue; }
        const bones = h.bones(t), head = bones[1];
        for (const [name, a, b, r] of bones) {
          if (!seen(a.clone().lerp(b, 0.5), t) && !seen(b, t)) continue;
          const arm = /lengan|tangan/.test(name), side = name.endsWith('kanan') ? 1 : 0;
          if (arm && !(name.startsWith('tangan') && h.holding(side, t))) for (let u = 0.3; u <= 1; u += 0.175) { const d = a.clone().lerp(b, u).distanceTo(head[1]) - (DIM.headR * h.home.scale + r * 0.55); if (d < -0.012) put(through, `${at} ${name} masuk kepala`, -d); }
          if (/^(tangan|lengan bawah)/.test(name) && h.holding(side, t)) continue;
          for (const o of h.solids) { const d = depth([name, a, b, r], o); if (d > 0.014 + (o.soft ?? 0) + (name.startsWith('kaki') ? 0.012 : 0)) put(through, `${at} ${name} masuk ${o.name}`, d); }
        }
        if (h.sight.on && h.sight.miss > (free(h, t) ? 26 : 14) && seen(h.part('head', t), t)) put(blind, at, h.sight.miss);
        // Tangan yang sedang berayun boleh tertinggal sesaat: sampai sembilan senti, asal tiga frame sebelum atau sesudahnya sudah pas lagi.
        const slip = [...h.slip], at3 = (i: 0 | 1, q: number) => { h.part('R', q); return h.slip[i]; };
        for (const i of [0, 1] as const) if (slip[i] > (free(h, t) ? 0.12 : 0.03) && seen(h.part(i ? 'R' : 'L', t), t) && !(slip[i] < 0.09 && Math.min(at3(i, t - 3), at3(i, t + 3)) < 0.03)) put(loose, `${at} ${i ? 'kanan' : 'kiri'}`, slip[i] * 100);
        // Siku yang meloncat: penyelesaian lengannya berganti sisi.
        const now = [bones[2][2], bones[8][2]], hands = [bones[3][2], bones[9][2]];
        if (old && gone === take) now.forEach((e, i) => { if (!seen(e, t)) return; const m = e.distanceTo(old![i]) / step; if (m > 0.075 && m > 2.2 * (hands[i].distanceTo(old![i + 2]) / step + bones[0][2].distanceTo(old![4]) / step)) snapped.push(`${at} ${i ? 'kanan' : 'kiri'} ${(m * 100).toFixed(0)} cm`); });
        old = [...now, ...hands, bones[0][2]]; take = gone;
      }
    }
    const worst = (m: Map<string, number>, unit: string) => [...m].sort((a, b) => b[1] - a[1]).slice(0, SHOWN).map(([k, v]) => `${k} (${unit === 'cm' ? (v * (v < 1 ? 100 : 1)).toFixed(1) : v.toFixed(0)} ${unit})`).join(', ');
    yield [!through.size, 'badan tidak menembus benda padat atau kepalanya sendiri', through.size ? `${through.size} kali: ${worst(through, 'cm')}` : ''];
    yield [!blind.size, 'tatapan sampai ke sasarannya', blind.size ? `${blind.size} kali: ${worst(blind, 'derajat')}` : ''];
    yield [!loose.size, 'tangan benar-benar di pegangannya', loose.size ? `${loose.size} kali: ${worst(loose, 'cm')}` : ''];
    yield [!snapped.length, 'siku tidak meloncat', some(snapped)];

    /* Satu frame yang meloncat sendiri: lebih jauh dari frame sebelum dan sesudahnya, dan terlihat kamera. Gerak yang memang cepat tetangganya juga cepat. */
    const popped: string[] = [], MOST = { head: 0.02, L: 0.035, R: 0.035, Ltip: 0.05, Rtip: 0.05, LF: 0.06, RF: 0.06 }, names = Object.keys(MOST) as Array<keyof typeof MOST>;
    for (const h of real.filter((q) => stage.people[q.id] === q)) {
      const track = names.map(() => new Map<number, T.Vector3>()), faces = new Map<number, T.Vector3>();
      // Dua frame sebelum adegannya ikut dilihat: kaki yang sedang terayun waktu gambarnya berganti bukan loncatan.
      for (let t = Math.max(0, A - 2); t < B; t++) {
        if (away(h, t)) continue;
        names.forEach((n, i) => track[i].set(t, stage.inSet(h.part(n, t)).clone()));
        faces.set(t, new T.Vector3(0, 0, 1).applyQuaternion(h.facing('head', t)));
      }
      const alone = (m: Map<number, T.Vector3>, far: (a: T.Vector3, b: T.Vector3) => number, least: number, name: string) => {
        const gap = (t: number) => { const a = m.get(t - 1), b = m.get(t); return a && b && show.takeAt(t) === show.takeAt(t - 1) ? far(a, b) : 0; };
        // Tetangganya boleh di gambar sebelah: kaki yang mulai terayun tepat di potongan kamera bukan loncatan.
        const next = (t: number) => { const a = m.get(t - 1), b = m.get(t), d = a && b ? far(a, b) : 0; return d < 1 ? d : 0; };
        for (const t of m.keys()) { if (t < A) continue; const d = gap(t); if (d > least && d > 2.6 * Math.max(next(t - 1), next(t + 1), next(t - 2)) && (name === 'muka' ? onScreen(track[0].get(t)!, t) : onScreen(m.get(t)!, t) || onScreen(m.get(t - 1)!, t - 1))) popped.push(`${h.id} ${show.shotAt(t).name} ${t - Math.round(show.shotAt(t).from)} ${name} ${name === 'muka' ? `${((d * 180) / Math.PI).toFixed(0)} derajat` : `${(d * 100).toFixed(0)} cm`}`); }
      };
      names.forEach((n, i) => alone(track[i], (a, b) => a.distanceTo(b), MOST[n], n));
      alone(faces, (a, b) => a.angleTo(b), 0.14, 'muka');
    }
    yield [!popped.length, 'tidak ada badan yang meloncat satu frame', popped.length ? `${popped.length} kali: ${some(popped)}` : ''];
  }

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
  // Orang yang berdiri diam tetap hidup: dadanya mengembang.
  const breathes = (h: Human, a: number, b: number) => { const k = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => h.breath(a + (b - a) * u)); return Math.max(...k) - Math.min(...k) > 0.12; };
  const least = o.crowd ?? 2, lonely: string[] = [], frozen: string[] = [];
  for (const s of show.shots.filter((q) => mine(q.from))) {
    const crowd = Math.max(...[0.15, 0.35, 0.55, 0.75, 0.92].map((u) => stage.extras.filter((e) => inView(e.h, s.from + s.len * u, 34)).length));
    if (crowd < least) lonely.push(`${s.name} ${crowd}`);
    for (const h of all) {
      if (still.has(h.id) || !inView(h, s.from + Math.floor(s.len * 0.5), 16)) continue;
      const a = s.from + 1, b = Math.min(s.from + s.len - 1, a + 40), at: T.Vector3[][] = [];
      for (let q = a; q <= b; q += 3) at.push((['head', 'L', 'R'] as const).map((k) => h.part(k, q)));
      if (Math.max(...at.flatMap((r) => r.map((p, i) => p.distanceTo(at[0][i])))) < 0.012 && !breathes(h, a, b)) frozen.push(`${h.id} di ${s.name}`);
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
      const at = h.headAt(t), face = new T.Vector3(0, 0, 1).applyQuaternion(h.facing('head', t));
      seen++;
      if (face.dot(eye.set(...show.camera(t).eye).sub(at).normalize()) < 0.25) back++;
    }
    yield [back < seen * 0.14, `${id}: ${Math.round(100 - (100 * back) / Math.max(1, seen))}% ganti wajah terlihat kamera`, `${back} dari ${seen} membelakangi`];
  }
}
