/** Jack & Benny · 01 · Kuncinya!: pemeran, kamera, dan suara. Kejadian dan aktingnya ada di berkas babak a sampai h. */
import type { TakeKey } from 'rigmo/sim/acting/show';
import { makeCurve } from 'rigmo/studio/curves';
import { fstopToBlur, SceneBuilder, type FilmSource, type TK } from 'rigmo/studio/filmKit';
import type { V3 } from 'rigmo/studio/scene';
import { ORIGIN, show } from './panggung';
import { ID } from './set';

const FPS = 24, sec = (f: number) => f / FPS;
const CURVE = { out: 'cubicOut', soft: 'cubicInOut', line: 'linear', cut: 'cubicOut' } as const;
/** Jarak kunci saat kamera mengikuti benda, frame film. */
const STEP = 5;
const at = (p: V3): V3 => [p[0] + ORIGIN[0], p[1] + ORIGIN[1], p[2] + ORIGIN[2]];
const follows = (k: TakeKey) => typeof k.eye === 'function' || typeof k.at === 'function';

export function buildKunci() {
  const b = new SceneBuilder(ID, '01 · Kuncinya!', { lines: {} });
  const put = (id: string, character: string, name: string, x: number, z: number, yaw: number, y = 0) => b.actor(id, character, name, ORIGIN[0] + x, ORIGIN[2] + z, yaw, 'idle', 'neutral', 0, y);
  put('jack', 'jb_jack', 'Jack', 0.4, 0.42, 0, 0.95);
  put('benny', 'jb_benny', 'Benny', -0.4, 0.42, 0, 0.95);
  put('walt', 'jb_walt', 'Sheriff Walt', 2.4, 0.1, 90, 0.95);
  put('moe', 'moe', 'Moe', 6, -1.6, -90);
  put('rosa', 'jb_rosa', 'Rosa', -5, -1.7, 90);
  put('billy', 'billy', 'Billy', -7, 3.1, 90);
  put('clara', 'clara', 'Clara', -9, -3, 90);
  put('hank', 'hank', 'Hank', 9, -3.4, -90);
  put('doc', 'doc', 'Doc', 9, 3.6, -90);
  b.horse('dusty', 'Dusty', 'buckskin', ORIGIN[0] + 4.75, ORIGIN[2], 90);

  // Satu kamera Studio per pengambilan gambar. Putaran dan zoom memakai kuncinya sendiri, bagian yang mengikuti benda
  // ditulis sebagai kunci rapat berkurva Smooth Path.
  const lens: Array<Array<TakeKey['via']>> = [];
  show.takes.forEach((take, n) => {
    // Pose pembuka potongan berikutnya sudah berlaku setengah frame sebelum potongannya, jadi berhenti sebelum itu.
    const last = take.shots[take.shots.length - 1], end = last.from + last.len - 0.6;
    const from = show.shotAt(take.from).film0, F = (t: number) => Math.round(show.film(t)), keys: TK[] = [], seen = (f: number) => { const c = show.camera(Math.min(end, show.script(f)), n); return { eye: at(c.eye), target: at(c.at) }; };
    take.keys.forEach((k, i) => {
      const next = take.keys[i + 1], a = F(k.t), z = next ? F(next.t) : a;
      if (next && z <= a) return;
      if (next && (follows(k) || follows(next)) && k.via !== 'cut') for (let f = a; f < z - STEP * 0.5; f += STEP) keys.push({ at: sec(f), mode: 'point', curve: 'smoothPath', ...seen(f) });
      else keys.push({ at: sec(a), mode: 'point', curve: CURVE[k.via], ...seen(a) });
    });
    const zoom = take.keys.some((k) => k.mm !== take.keys[0].mm), s = take.shots[0];
    lens.push(take.keys.map((k) => k.via));
    b.shot(sec(from), {
      label: s.name, focal: take.keys[0].mm, aperture: s.fstop ?? 5.6, shake: s.shake ?? 0.012, shakeFreq: 1.1,
      jolts: take.shots.flatMap((q) => (q.jolts ?? []).map(([n, amp]): [number, number, number] => [sec(show.film(q.f(n))), amp, 13])),
      focalKeys: zoom ? take.keys.map((k) => [sec(F(k.t)), k.mm]) : undefined, keys,
    });
  });
  b.mix(0, sec(show.film24), 'media/the-key.mp3');
  const film = b.build(sec(show.film24), { aspect: '16:9', summary: 'Jack and Benny are locked in a jail wagon in the middle of a busy market. The key hangs one hand away.' });
  film.cinematography.cameras.forEach((c, i) => {
    // Zoom memakai kurva yang sama dengan gerak kameranya, dan bukaan lensa berganti halus di pergantian adegan.
    c.lensKeys?.forEach((k, j) => { k.curve = makeCurve(CURVE[lens[i][j]]); });
    const take = show.takes[i], stops = take.shots.map((s) => fstopToBlur(s.fstop ?? take.shots[0].fstop ?? 5.6));
    if (stops.some((q) => q !== stops[0])) c.opticsKeys = take.shots.flatMap((s, j) => [0, Math.max(1, s.filmLen - 14)].map((d, n) => ({ id: `${c.id}_o${j}${n}`, frame: s.film0 + d, autoFocus: true, focusDist: c.focusDist, aperture: stops[j], motionBlur: 0, exposure: c.exposure, curve: makeCurve('sineInOut') })));
  });
  return film;
}

export default { project: 'jack_benny', title: 'Jack & Benny', map: 'copper_valley', look: 'ceria', build: buildKunci } satisfies FilmSource;
