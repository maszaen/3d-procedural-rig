/**
 * Panggung akting → scene Studio: pemeran, kudanya, kamera, dan suaranya. Satu kamera Studio per pengambilan gambar. Putaran
 * dan zoom memakai kuncinya sendiri, bagian yang mengikuti benda ditulis sebagai kunci rapat berkurva Smooth Path, jadi
 * semuanya tetap bisa diatur di Studio.
 *
 *   export default { project: 'project', title: 'Judul', map: 'copper_valley', look: 'ceria',
 *     build: () => actingScene(stage, { name: '01 · Halo', actors: { rani: 'Rani' }, audio: 'media/halo.mp3' }) } satisfies FilmSource;
 */
import type { V3 } from '../../sim/acting/human';
import type { Aim, TakeKey } from '../../sim/acting/show';
import type { LookClip, SceneLook } from '../../look/look';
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
  /** Grafis dari src/graphics/clips.ts di atas gambarnya, dalam frame shot. */
  graphics?: Array<{ shot: string; from: number; to: number; id: string; data?: Record<string, string | number> }>;
}

const FPS = 24, sec = (f: number) => f / FPS;
const CURVE = { out: 'cubicOut', soft: 'cubicInOut', line: 'linear', cut: 'cubicOut' } as const;
/** Jarak kunci saat kamera mengikuti benda, frame film. */
const STEP = 5;
const moves = (a?: Aim) => typeof a === 'function' && !a.still, follows = (k: TakeKey) => moves(k.eye) || moves(k.at);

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
    const last = take.shots[take.shots.length - 1], next0 = show.takes[n + 1], end = next0?.inside ? next0.from - 0.05 : last.from + last.len - 0.6, first = take.shots[0], film = take.setup ?? first, keys: TK[] = [];
    const F = (t: number) => Math.round(show.film(t)), start = F(take.from), seen = (f: number) => { const c = show.camera(Math.min(end, show.script(f)), n); return { eye: at(c.eye), target: at(c.at) }; };
    take.keys.forEach((k, i) => {
      const next = take.keys[i + 1], a = F(k.t), z = next ? F(next.t) : a;
      if (next && z <= a) return;
      if (next && (follows(k) || follows(next)) && k.via !== 'cut') for (let f = a; f < z - STEP * 0.5; f += STEP) keys.push({ at: sec(f), mode: 'point', curve: 'smoothPath', ...seen(f) });
      // Kunci terakhir yang mengikuti orang terus mengikutinya sampai gambarnya habis.
      else if (!next && follows(k)) { const stop = Math.max(a, F(end)); for (let f = a; f < stop - STEP * 0.5; f += STEP) keys.push({ at: sec(f), mode: 'point', curve: 'smoothPath', ...seen(f) }); keys.push({ at: sec(stop), mode: 'point', curve: 'smoothPath', ...seen(stop) }); }
      else keys.push({ at: sec(a), mode: 'point', curve: CURVE[k.via], ...seen(a) });
    });
    const zoom = take.keys.some((k) => k.mm !== take.keys[0].mm);
    lens.push(take.keys.map((k) => k.via));
    // Fokus yang ditulis sendiri: jarak dari lensa ke yang harus tajam, dan pindah fokus di antara dua kuncinya.
    const sharp = (t: number) => { const c = show.camera(Math.min(end, t), n), p = c.focus!; return Math.hypot(p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]); }, focused = take.keys.some((k) => k.focus), focusKeys: Array<[number, number]> = [];
    if (focused) take.keys.forEach((k, i) => {
      const next = take.keys[i + 1], a = F(k.t), z = next ? F(next.t) : Math.round(show.film(end));
      focusKeys.push([sec(a), sharp(k.t)]);
      if (moves(k.focus) || moves(next?.focus) || follows(k)) for (let f = a + 6; f < z - 3; f += 6) focusKeys.push([sec(f), sharp(show.script(f))]);
    });
    b.shot(sec(start), {
      label: take.setup ? `${first.name} ${take.setup.name ?? show.takes.slice(0, n + 1).filter((k) => k.shots[0] === first).length}` : first.name, focal: take.keys[0].mm, aperture: film.fstop ?? first.fstop ?? 5.6, shake: film.shake ?? first.shake ?? 0.012, shakeFreq: 1.1,
      jolts: take.setup ? (take.setup.jolts ?? []).map(([f, amp]): [number, number, number] => [sec(show.film(first.f(f))), amp, 13]) : take.shots.flatMap((q) => (q.jolts ?? []).map(([f, amp]): [number, number, number] => [sec(show.film(q.f(f))), amp, 13])),
      focalKeys: zoom ? take.keys.map((k) => [sec(F(k.t)), k.mm]) : undefined, focusKeys: focused ? focusKeys : undefined, keys,
    });
  });
  for (const { shot, from, to, id, data } of o.graphics ?? []) { const { f } = show.find(shot); b.graphic(sec(show.film(f(from))), sec(show.film(f(to))), id, data ?? {}); }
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

/**
 * Look yang berganti tiap shot: klip penuh di timeline Look, sepanjang shotnya. Untuk scene yang berpindah tempat atau jam.
 *
 *   look: shotLooks(stage, 'senja', { kamar: 'lampu', jembatan: { preset: 'malam', values: { sunAzimuth: 80 } } })
 *
 * `spans` = hanya di bagian-bagian ini, dalam frame shotnya: shot yang gambarnya bolak-balik antara di dalam dan di luar ruangan.
 */
export function shotLooks(stage: AnyStage, base: string, by: Record<string, string | { preset: string; values?: LookClip['values']; spans?: Array<[number, number]> }>): SceneLook {
  const { show } = stage;
  return {
    preset: base, values: {},
    clips: Object.entries(by).flatMap(([name, look]) => {
      const s = show.find(name), { preset, values, spans } = typeof look === 'string' ? { preset: look, values: undefined, spans: undefined } : look, film = (n: number) => Math.round(show.film(s.f(n)));
      return (spans ? spans.map(([a, b]) => [film(a), film(b)]) : [[s.film0, s.film0 + s.filmLen]]).map(([f0, f1], i) => ({ id: `${stage.id}_${name}${spans ? `_${i}` : ''}`.replace(/\W/g, '_'), preset, name, f0, f1, fadeIn: 0, fadeOut: 0, strength: 1, ...(values && { values }) }));
    }),
  };
}
