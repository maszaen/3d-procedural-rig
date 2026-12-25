/** Jack & Benny · 01 · Kuncinya!: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas babak a sampai h. */
import { actingScene } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

const build = () => actingScene(stage, {
  name: '01 · Kuncinya!',
  summary: 'Jack and Benny are locked in a jail wagon in the middle of a busy market. The key hangs one hand away.',
  actors: {
    jack: 'Jack', benny: 'Benny', walt: { name: 'Sheriff Walt', x: 2.4 }, moe: 'Moe', rosa: 'Rosa', billy: 'Billy',
    clara: { name: 'Clara', x: -9, z: -3 }, hank: { name: 'Hank', x: 9, z: -3.4, yaw: -90 }, doc: { name: 'Doc', x: 9, z: 3.6, yaw: -90 },
  },
  horses: { dusty: 'Dusty' },
  audio: 'media/the-key.mp3',
});

export default { project: 'jack_benny', title: 'Jack & Benny', map: 'copper_valley', look: 'ceria', build } satisfies FilmSource;
