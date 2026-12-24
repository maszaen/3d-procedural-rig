/** Jack & Benny · 01 · The Key: pemeran, kamera, dan suara. Kejadian dan aktingnya ada di berkas babak a sampai h. */
import { makeCurve } from 'rigmo/studio/curves';
import { SceneBuilder, type FilmSource, type TK } from 'rigmo/studio/filmKit';
import type { V3 } from 'rigmo/studio/scene';
import { ORIGIN, show } from './panggung';
import { ID } from './set';

const FPS = 24, sec = (f: number) => f / FPS;
const CURVE = { out: 'cubicOut', soft: 'cubicInOut', line: 'linear', cut: 'cubicOut' } as const;
const at = (p: V3): V3 => [p[0] + ORIGIN[0], p[1] + ORIGIN[1], p[2] + ORIGIN[2]];

export function buildKunci() {
  const b = new SceneBuilder(ID, '01 · The Key', { lines: {} });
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

  const lens: Array<{ curve: keyof typeof CURVE }[]> = [];
  for (const s of show.shots) {
    // Potongan di dalam satu shot (via 'cut') jadi kamera sendiri di Studio.
    const parts: Array<typeof s.cam> = [[]];
    for (const k of s.cam) { parts[parts.length - 1].push(k); if (k.via === 'cut') parts.push([]); }
    parts.forEach((keys, i) => {
      const from = s.from + (i ? keys[0].f : 0), mm = keys[0].mm ?? 35, zoom = keys.some((k) => (k.mm ?? mm) !== mm);
      lens.push(keys.map((k) => ({ curve: k.via ?? 'soft' })));
      b.shot(sec(from), {
        label: parts.length > 1 ? `${s.name} ${i + 1}` : s.name, focal: mm, aperture: s.fstop ?? 5.6, shake: s.shake ?? 0, shakeFreq: 7,
        jolts: s.jolts?.filter(([f]) => s.from + f >= from && f < (parts[i + 1]?.[0]?.f ?? s.len)).map(([f, amp]) => [sec(s.from + f), amp, 13]),
        focalKeys: zoom ? keys.map((k) => [sec(s.from + k.f), k.mm ?? mm]) : undefined,
        keys: keys.map((k): TK => ({ at: sec(s.from + k.f), mode: 'point', curve: CURVE[k.via ?? 'soft'], eye: at(k.eye), target: at(k.at) })),
      });
    });
  }
  b.mix(0, sec(show.length), 'media/the-key.mp3');
  const film = b.build(sec(show.length), { aspect: '16:9', summary: 'Jack and Benny are locked in a jail wagon in the middle of a busy market. The key hangs one hand away.' });
  // Zoom memakai kurva yang sama dengan gerak kameranya.
  film.cinematography.cameras.forEach((c, i) => c.lensKeys?.forEach((k, j) => { k.curve = makeCurve(CURVE[lens[i][j].curve]); }));
  return film;
}

export default { project: 'jack_benny', title: 'Jack & Benny', map: 'copper_valley', look: 'ceria', build: buildKunci } satisfies FilmSource;
