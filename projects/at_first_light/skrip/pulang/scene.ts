/** At First Light · 04 · Pulang: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per bagian. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { stage } from './panggung';
import './set';

/** Di dalam gua tidak ada langit. Di luarnya malam, dan makin dekat ke rumah makin dekat ke pagi. */
const night = { sunPower: 1.15, ambient: 0.62, exposure: 0.3, skyPower: 0.8, contrast: 1, vignette: 0.24 };
const look = shotLooks(stage, 'gua', {
  langit: { preset: 'malam_biru', values: { ...night, sunPower: 1.7, sunAzimuth: 60, sunHeight: 52 } }, hutan: { preset: 'malam_biru', values: night }, jendela: { preset: 'malam_biru', values: night }, pintu: { preset: 'lampu', values: { sunPower: 0.12 } }, rumah: 'lampu',
});
const build = () => actingScene(stage, {
  name: '04 · Pulang',
  summary: 'He wakes behind the waterfall and runs home through the dark, with one full bottle and a borrowed lamp.',
  actors: { jack: 'Jack', pemburu: 'Hunter', istri: 'Wife', bunga: 'Bunga' },
  audio: 'media/pulang.mp3',
});

export default { project: 'at_first_light', title: 'At First Light', map: 'copper_valley', look, build } satisfies FilmSource;
