/** At First Light · 03 · Lolos: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per bagian. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

/** Lembahnya jernih, matahari pertama kena puncaknya. Di balik air terjun cahayanya cuma yang tembus lewat air. */
const look = shotLooks(stage, 'fajar', {
  rumahnya: { preset: 'fajar', spans: [[50, 104]], values: { view: 2700, haze: 0.02, ambient: 1.5, ambientSky: '#a3b4e6', ambientGround: '#a08a8c', sunPower: 4.2, sunColor: '#ffc088', contrast: 1.9 } },
  'batu basah': { preset: 'fajar', values: { sunPower: 1.5, ambient: 1.15, ambientSky: '#7fcbd0', ambientGround: '#2a5a60', exposure: 0.12 } } });
const build = () => actingScene(stage, {
  name: '03 · Lolos',
  summary: 'A coin goes up, a woman screams a name, and the man on the plank gets one chance.',
  actors: { jack: 'Jack', sersan: 'Sergeant', kapten: 'Captain', rekrut: 'Recruit', istri: 'Wife' }, horses: { kuda: 'Horse' },
  audio: 'media/lolos.mp3',
});

export default { project: 'at_first_light', title: 'At First Light', map: 'copper_valley', look, build } satisfies FilmSource;
