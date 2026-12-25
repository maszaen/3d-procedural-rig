/**
 * Panggung akting → scene Studio: pemeran, kudanya, kamera, dan suaranya. Satu kamera Studio per pengambilan gambar. Putaran
 * dan zoom memakai kuncinya sendiri, bagian yang mengikuti benda ditulis sebagai kunci rapat berkurva Smooth Path, jadi
 * semuanya tetap bisa diatur di Studio.
 *
 *   export default { project: 'jack_benny', title: 'Jack & Benny', map: 'copper_valley', look: 'ceria',
 *     build: () => actingScene(stage, { name: '01 · Kuncinya!', actors: { jack: 'Jack' }, audio: 'media/the-key.mp3' }) } satisfies FilmSource;
 */
import type { V3 } from '../../sim/acting/human';
import type { TakeKey } from '../../sim/acting/show';
import { makeCurve } from '../curves';
import { fstopToBlur, SceneBuilder, type TK } from '../filmKit';
import type { AnyStage } from './stage';

type Build = Parameters<SceneBuilder['build']>[1];

export interface ActingSceneOpts {
  name: string;
  summary?: string;
  aspect?: NonNullable<Build>['aspect'];
  /** Nama tiap pemeran di Studio. Letaknya = rumahnya di panggung, kecuali ditulis lain. */
  actors: Record<string, string | { name: string; x?: number; y?: number; z?: number; yaw?: number }>;
  horses?: Record<string, string>;
  /** Berkas suara yang sudah jadi, di folder project. */
  audio?: `media/${string}`;
}

const FPS = 24, sec = (f: number) => f / FPS;
const CURVE = { out: 'cubicOut', soft: 'cubicInOut', line: 'linear', cut: 'cubicOut' } as const;
/** Jarak kunci saat kamera mengikuti benda, frame film. */
const STEP = 5;
const follows = (k: TakeKey) => typeof k.eye === 'function' || typeof k.at === 'function';

export function actingScene(stage: AnyStage, o: ActingSceneOpts) {
  const { show, origin: O } = stage, b = new SceneBuilder(stage.id, o.name, { lines: {} }), at = (p: V3): V3 => [p[0] + O[0], p[1] + O[1], p[2] + O[2]];
  for (const [id, who] of Object.entries(o.actors)) {
    const { name, x, y, z, yaw } = { ...stage.people[id].home, ...(typeof who === 'string' ? { name: who } : who) };
    b.actor(id, stage.looks[id], name, O[0] + x, O[2] + z, yaw, 'idle', 'neutral', 0, y);
  }
  for (const { actor, coat, x, z, yaw } of stage.horses) b.horse(actor.id, o.horses?.[actor.id] ?? actor.id, coat, O[0] + x, O[2] + z, yaw);

  const lens: Array<Array<TakeKey['via']>> = [];
  show.takes.forEach((take, n) => {
    // Pose pembuka potongan berikutnya sudah berlaku setengah frame sebelum potongannya, jadi berhenti sebelum itu.
    const last = take.shots[take.shots.length - 1], end = last.from + last.len - 0.6, first = take.shots[0], keys: TK[] = [];
    const F = (t: number) => Math.round(show.film(t)), seen = (f: number) => { const c = show.camera(Math.min(end, show.script(f)), n); return { eye: at(c.eye), target: at(c.at) }; };
    take.keys.forEach((k, i) => {
      const next = take.keys[i + 1], a = F(k.t), z = next ? F(next.t) : a;
      if (next && z <= a) return;
      if (next && (follows(k) || follows(next)) && k.via !== 'cut') for (let f = a; f < z - STEP * 0.5; f += STEP) keys.push({ at: sec(f), mode: 'point', curve: 'smoothPath', ...seen(f) });
      else keys.push({ at: sec(a), mode: 'point', curve: CURVE[k.via], ...seen(a) });
    });
    const zoom = take.keys.some((k) => k.mm !== take.keys[0].mm);
    lens.push(take.keys.map((k) => k.via));
    b.shot(sec(first.film0), {
      label: first.name, focal: take.keys[0].mm, aperture: first.fstop ?? 5.6, shake: first.shake ?? 0.012, shakeFreq: 1.1,
      jolts: take.shots.flatMap((q) => (q.jolts ?? []).map(([f, amp]): [number, number, number] => [sec(show.film(q.f(f))), amp, 13])),
      focalKeys: zoom ? take.keys.map((k) => [sec(F(k.t)), k.mm]) : undefined, keys,
    });
  });
  if (o.audio) b.mix(0, sec(show.film24), o.audio);
  const film = b.build(sec(show.film24), { aspect: o.aspect ?? '16:9', summary: o.summary });
  film.cinematography.cameras.forEach((c, i) => {
    // Zoom memakai kurva yang sama dengan gerak kameranya, dan bukaan lensa berganti halus di pergantian adegan.
    c.lensKeys?.forEach((k, j) => { k.curve = makeCurve(CURVE[lens[i][j]]); });
    const take = show.takes[i], stops = take.shots.map((s) => fstopToBlur(s.fstop ?? take.shots[0].fstop ?? 5.6));
    if (stops.some((q) => q !== stops[0])) c.opticsKeys = take.shots.flatMap((s, j) => [0, Math.max(1, s.filmLen - 14)].map((d, n) => ({ id: `${c.id}_o${j}${n}`, frame: s.film0 + d, autoFocus: true, focusDist: c.focusDist, aperture: stops[j], motionBlur: 0, exposure: c.exposure, curve: makeCurve('sineInOut') })));
  });
  return film;
}
