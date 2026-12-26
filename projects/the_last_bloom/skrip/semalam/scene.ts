/** The Last Bloom · 02 · Semalam: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per shot. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

const build = () => actingScene(stage, {
  name: '02 · Semalam',
  summary: 'The night before. One silver coin, one bottle nobody will sell, and a long bridge home.',
  actors: { jack: 'Jack', kapten: 'Captain', sersan: 'Sergeant', istri: 'Jack\'s Wife', bunga: 'Bunga', rekrut: 'Recruit', penjaga: 'Sentry' },
  horses: { kuda: 'Captain\'s Horse' },
  graphics: [{ shot: 'koin', from: 10, to: 82, id: 'waktu', data: { isi: 'Semalam' } }],
  audio: 'media/semalam.mp3',
});

export default { project: 'the_last_bloom', title: 'The Last Bloom', map: 'copper_valley', look: shotLooks(stage, 'malam_biru', { koin: 'sore', bunga: 'lampu', gudang: 'bulan_ruang' }), build } satisfies FilmSource;
