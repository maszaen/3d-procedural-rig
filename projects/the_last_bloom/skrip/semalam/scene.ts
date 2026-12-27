/** The Last Bloom · 02 · Semalam: isi scene di Studio. Kejadian, akting, dan kameranya ada di berkas per shot. */
import { actingScene, shotLooks } from 'rigmo/studio/acting/scene';
import type { FilmSource } from 'rigmo/studio/filmKit';
import { show, stage } from './panggung';
import './set';
import { outdoors } from './e_curi';
import { dawn } from './f_lari';

const build = () => actingScene(stage, {
  name: '02 · Semalam',
  summary: 'The night before. One silver coin, one bottle nobody will sell, a promise made at a bedside, and a long bridge home.',
  actors: { jack: 'Jack', kapten: 'Captain', sersan: 'Sergeant', istri: 'Jack\'s Wife', bunga: 'Bunga', rekrut: 'Recruit', penjaga: 'Sentry' },
  horses: { kuda: 'Captain\'s Horse', kuda_jembatan: 'Captain\'s Horse, Bridge' },
  graphics: [{ shot: 'ketuk', from: 12, to: 78, id: 'waktu', data: { isi: 'Semalam' } }],
  audio: 'media/semalam.mp3',
});

/** Di dalam gudang malam itu gelap berlampu, di luarnya malam biru. Selagi ia lari lewat ngarai langitnya mulai pucat: sebentar lagi pagi. */
const indoors = (() => { const out: Array<[number, number]> = []; let from = 0; for (const [a, b] of outdoors) { out.push([from, a]); from = b; } out.push([from, show.find('curi').len]); return out; })();
const look = shotLooks(stage, 'malam_biru', { ketuk: 'sore', koin: 'sore', senja: 'sore', rumah: 'lampu', curi: { preset: 'bulan_ruang', spans: indoors }, kepung: 'subuh' });
const run = show.find('lari');
look.clips!.push({ id: `${stage.id}_fajar_mulai`, preset: 'subuh', name: 'lari', f0: run.film0 + dawn.from, f1: run.film0 + run.filmLen, fadeIn: dawn.fade, fadeOut: 0, strength: 1 });

export default { project: 'the_last_bloom', title: 'The Last Bloom', map: 'copper_valley', look, build } satisfies FilmSource;
