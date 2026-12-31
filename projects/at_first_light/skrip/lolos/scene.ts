/** At First Light · 03 · Lolos: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per bagian. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

/** Dari atas bibirnya sampai ke dasar lembah: udara lembap di antaranya, dan matahari pertama sudah sampai di padang rumputnya. */
const look = shotLooks(stage, 'fajar', {
  'air terjun': { preset: 'fajar', values: { view: 1500, haze: 0.1, ambient: 2.1, ambientSky: '#b4c4ee', ambientGround: '#a5968f', sunPower: 4.6, sunColor: '#ffcf9c', contrast: 1.35 } } });
const build = () => actingScene(stage, {
  name: '03 · Lolos',
  summary: 'A coin goes up, a woman screams a name, and the man on the plank gets one chance.',
  actors: { jack: 'Jack', sersan: 'Sergeant', kapten: 'Captain', rekrut: 'Recruit', istri: 'Wife' }, horses: { kuda: 'Horse' },
  audio: 'media/lolos.mp3',
});

export default { project: 'at_first_light', title: 'At First Light', map: 'copper_valley', look, build } satisfies FilmSource;
