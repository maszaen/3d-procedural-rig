import { actingScene } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

const build = () =>
  actingScene(stage, {
    name: '03 · Lolos',
    summary: 'Back on Redrock Bridge at dawn. Jack waits for every eye to turn away.',
    actors: { jack: 'Jack', sersan: 'Sergeant', kapten: 'Captain', rekrut: 'Recruit' },
    horses: { kuda: 'Horse' },
    audio: 'media/lolos.mp3',
  });
export default { project: 'at_first_light', title: 'At First Light', map: 'copper_valley', look: 'fajar', build } satisfies FilmSource;
