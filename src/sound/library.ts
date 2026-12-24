/**
 * Katalog suara: rekaman di `public/audio`, efek yang bisa dipasang di timeline, derap kuda, dan musik prosedural.
 * Rekaman baru: taruh filenya di `public/audio`, daftarkan di RECORDINGS (test-sound.ts mengecek keduanya cocok).
 * Efek baru: tambah di SOUNDS. Yang tidak punya `play` disintesis di synth.ts.
 */
import { mediaUrl } from '../studio/media';

export interface Recording {
  /** Di bawah `public/audio/`. */
  file: string;
  name: string;
  about: string;
  /** Panjang file, detik. */
  sec: number;
  /** Sumber dan syarat pakai, bila tercatat. */
  license?: string;
}

const MACLEOD = 'Kevin MacLeod (incompetech.com), CC BY 4.0: cantumkan kredit di deskripsi video.';

export const RECORDINGS = {
  revolver: { file: 'sfx/revolver_357_shot.mp3', name: 'Tembakan revolver', about: 'Magnum .357 dari dekat.', sec: 3 },
  rifle: { file: 'sfx/rifle_shot_echo.mp3', name: 'Tembakan senapan', about: 'Bergema di lembah.', sec: 1.2 },
  gun_cock: { file: 'sfx/pistol_cock_hammer.mp3', name: 'Kokang revolver', about: 'Palu ditarik.', sec: 0.3 },
  door_slam: { file: 'sfx/door_slam_wood.mp3', name: 'Pintu kayu dibanting', about: 'Satu bantingan dengan gema ruangan.', sec: 4.3 },
  barn_door: { file: 'sfx/wooden_barn_door.mp3', name: 'Pintu kandang', about: 'Pintu kayu berat digeser dan berderit.', sec: 36.6 },
  neigh_long: { file: 'sfx/horse_neigh_2.mp3', name: 'Ringkikan panjang', about: 'Kuda gelisah.', sec: 8.7 },
  neigh: { file: 'sfx/horse_neigh_3.mp3', name: 'Ringkikan', about: 'Satu ringkikan.', sec: 3.1 },
  snort: { file: 'sfx/horse_snort.mp3', name: 'Dengus kuda', about: 'Satu dengusan.', sec: 0.7 },
  hoof_walk: { file: 'sfx/horse_walk_path.mp3', name: 'Kuda berjalan', about: 'Langkah di jalan setapak, bisa diulang.', sec: 47.1 },
  hoof_trot: { file: 'sfx/horse_trot.mp3', name: 'Kuda trot', about: 'Derap sedang, bisa diulang.', sec: 13.9 },
  hoof_gallop: { file: 'sfx/horse_gallop_dirt.mp3', name: 'Kuda gallop', about: 'Derap kencang di tanah, bisa diulang.', sec: 13 },
  steps_gravel: { file: 'sfx/footsteps_gravel.mp3', name: 'Langkah di kerikil', about: 'Orang berjalan.', sec: 91.8 },
  run_grass: { file: 'sfx/running_tall_grass.mp3', name: 'Lari di rumput', about: 'Orang berlari di rumput tinggi.', sec: 19.9 },
  wind_grass: { file: 'sfx/wind_tall_grass.mp3', name: 'Angin padang', about: 'Suasana angin di rumput tinggi.', sec: 85.2 },
  crickets: { file: 'sfx/countryside_night_crickets.mp3', name: 'Malam pedesaan', about: 'Suasana jangkrik.', sec: 299.2 },
  crowd: { file: 'sfx/crowd_small_restaurant.mp3', name: 'Keramaian restoran', about: 'Suasana orang mengobrol di ruangan kecil.', sec: 164.1, license: 'BigSoundBank.com, CC0.' },
  cowboy_sting: { file: 'music/cowboy_sting.mp3', name: 'Cowboy Stings', about: 'Beberapa aksen koboi pendek.', sec: 26.1, license: MACLEOD },
  in_the_west: { file: 'music/in_the_west.mp3', name: 'In The West', about: 'Tema barat singkat.', sec: 23.1, license: MACLEOD },
  pale_rider: { file: 'music/pale_rider.mp3', name: 'Pale Rider', about: 'Tegang, sepi, singkat.', sec: 27.7, license: MACLEOD },
  showdown: { file: 'music/showdown.mp3', name: 'Showdown', about: 'Tegang menjelang duel.', sec: 73.1, license: MACLEOD },
  western_streets: { file: 'music/western_streets.mp3', name: 'Western Streets', about: 'Jalan kota koboi, santai.', sec: 96, license: MACLEOD },
  smoking_gun: { file: 'music/smoking_gun.mp3', name: 'Smoking Gun', about: 'Barat yang percaya diri, 88 bpm.', sec: 188.2, license: MACLEOD },
  crossing_the_chasm: { file: 'music/crossing_the_chasm.mp3', name: 'Crossing the Chasm', about: 'Orkestra megah yang membangun, 100 bpm.', sec: 196.9, license: MACLEOD },
  lost_frontier: { file: 'music/lost_frontier.mp3', name: 'Lost Frontier', about: 'Luas dan epik.', sec: 264.9, license: MACLEOD },
} satisfies Record<string, Recording>;
export type RecordingId = keyof typeof RECORDINGS;

export const recordingUrl = (id: RecordingId) => mediaUrl(`audio/${RECORDINGS[id].file}`);

/** Lapisan rekaman untuk satu efek. */
interface Layer {
  rec: RecordingId;
  gain: number;
  delay?: number;
  rate?: number;
}

/** Efek yang dipasang sebagai kunci di timeline: `b.sfx(12.4, 'gunshot', 0.9, 'caleb')`. */
export const SOUNDS = {
  gunshot: { name: 'Tembakan revolver', play: [{ rec: 'revolver', gain: 0.9 }, { rec: 'rifle', gain: 0.35, delay: 0.02, rate: 0.9 }] },
  rifle: { name: 'Tembakan bergema', play: [{ rec: 'rifle', gain: 0.9 }] },
  gunCock: { name: 'Kokang revolver', play: [{ rec: 'gun_cock', gain: 0.9 }] },
  horseWhinny: { name: 'Ringkikan kuda', play: [{ rec: 'neigh', gain: 0.8 }] },
  snort: { name: 'Dengus kuda', play: [{ rec: 'snort', gain: 0.8 }] },
  doorSlam: { name: 'Banting pintu', play: [{ rec: 'door_slam', gain: 0.8 }] },
  barnDoor: { name: 'Pintu kandang', play: [{ rec: 'barn_door', gain: 0.85 }] },
  impact: { name: 'Benturan atau jatuh', play: [{ rec: 'door_slam', gain: 0.55, rate: 0.8 }] },
  trainWhistle: { name: 'Peluit kereta uap' },
  thunder: { name: 'Guntur atau dinamit' },
  punch: { name: 'Pukulan' },
  chime: { name: 'Lonceng kota' },
  bell: { name: 'Bel' },
  whistle: { name: 'Siulan' },
  click: { name: 'Klik' },
  tap: { name: 'Ketuk' },
} satisfies Record<string, { name: string; play?: Layer[] }>;
export type Sound = keyof typeof SOUNDS;
export const layersOf = (s: Sound): readonly Layer[] => (SOUNDS[s] as { play?: Layer[] }).play ?? [];

const fade = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
/** Derap otomatis dari laju kuda (m/s): kuat tiap rekaman dan laju putarnya. */
export const HOOVES: Array<{ rec: RecordingId; gain: number; at(v: number): number; rate(v: number): number }> = [
  { rec: 'hoof_walk', gain: 0.55, at: (v) => (v < 0.4 ? 0 : 1 - fade(v, 2.6, 3.8)), rate: (v) => 0.8 + v * 0.12 },
  { rec: 'hoof_trot', gain: 0.6, at: (v) => fade(v, 2.2, 3.2) * (1 - fade(v, 5.5, 7)), rate: (v) => 0.8 + (v - 2.2) * 0.08 },
  { rec: 'hoof_gallop', gain: 0.75, at: (v) => fade(v, 5, 6.5), rate: (v) => Math.min(1.45, 0.85 + (v - 6) * 0.07) },
];

/** Musik prosedural sederhana untuk mengira-ngira tempo sebelum ada musik sungguhan. */
export interface Mood {
  name: string;
  bpm: number;
  rootHz: number;
  /** Semiton di atas nada dasar. */
  notes: number[];
  /** Dengan perkusi. */
  pulse?: boolean;
  dark?: boolean;
}
export const MOODS = {
  frontier: { name: 'Perbatasan, tenang', bpm: 84, rootHz: 146.83, notes: [0, 3, 5, 7, 10, 12, 10, 7] },
  ranch: { name: 'Peternakan, hangat', bpm: 96, rootHz: 196, notes: [0, 4, 7, 9, 12, 9, 7, 4] },
  chase: { name: 'Kejar-kejaran', bpm: 144, rootHz: 146.83, notes: [0, 0, 7, 10, 12, 10, 7, 5], pulse: true, dark: true },
  mystery: { name: 'Misteri', bpm: 72, rootHz: 130.81, notes: [0, 1, 5, 7, 8, 7, 5, 1], dark: true },
  saloon: { name: 'Saloon, ceria', bpm: 112, rootHz: 220, notes: [0, 4, 7, 11, 12, 9, 7, 4] },
  mine: { name: 'Tambang, menegangkan', bpm: 66, rootHz: 110, notes: [0, 3, 6, 7, 10, 7, 6, 3], dark: true },
  climax: { name: 'Puncak', bpm: 152, rootHz: 164.81, notes: [0, 3, 7, 10, 12, 15, 12, 7], pulse: true, dark: true },
  epilogue: { name: 'Penutup', bpm: 78, rootHz: 174.61, notes: [0, 4, 7, 12, 14, 12, 9, 7] },
} satisfies Record<string, Mood>;
export type MoodId = keyof typeof MOODS;
