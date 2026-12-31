/** At First Light · 04 · Pulang: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per bagian. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

const look = shotLooks(stage, 'gua', {});
const build = () => actingScene(stage, {
  name: '04 · Pulang',
  summary: 'He wakes behind the waterfall and runs home through the dark, with one full bottle and a borrowed lamp.',
  actors: { jack: 'Jack', pemburu: 'Hunter', istri: 'Wife', bunga: 'Bunga' },
  audio: 'media/pulang.mp3',
});

export default { project: 'at_first_light', title: 'At First Light', map: 'copper_valley', look, build } satisfies FilmSource;
