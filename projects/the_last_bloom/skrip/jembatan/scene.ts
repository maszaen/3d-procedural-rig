/** The Last Bloom · 01 · Jembatan: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per shot. */
import { actingScene } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

const build = () => actingScene(stage, {
  name: '01 · Jembatan',
  summary: 'Dawn on Redrock Bridge. A man with a rope around his neck, and fingers nobody can see.',
  actors: { jack: 'Jack', sersan: 'Sergeant', kapten: 'Captain', rekrut: 'Recruit' },
  horses: { kuda: 'Horse' },
  audio: 'media/jembatan.mp3',
});

export default { project: 'the_last_bloom', title: 'The Last Bloom', map: 'copper_valley', look: 'fajar', build } satisfies FilmSource;
