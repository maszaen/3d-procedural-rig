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

const MACLEOD = 'Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description.';

export const RECORDINGS = {
  revolver: { file: 'sfx/revolver_357_shot.mp3', name: 'Revolver Shot', about: '.357 Magnum up close.', sec: 3 },
  rifle: { file: 'sfx/rifle_shot_echo.mp3', name: 'Rifle Shot', about: 'Echoes through the valley.', sec: 1.2 },
  gun_cock: { file: 'sfx/pistol_cock_hammer.mp3', name: 'Revolver Cock', about: 'The hammer is pulled back.', sec: 0.3 },
  door_slam: { file: 'sfx/door_slam_wood.mp3', name: 'Wooden Door Slam', about: 'One slam with room echo.', sec: 4.3 },
  barn_door: { file: 'sfx/wooden_barn_door.mp3', name: 'Barn Door', about: 'A heavy wooden door slides and creaks.', sec: 36.6 },
  neigh_long: { file: 'sfx/horse_neigh_2.mp3', name: 'Long Whinny', about: 'A restless horse.', sec: 8.7 },
  neigh: { file: 'sfx/horse_neigh_3.mp3', name: 'Whinny', about: 'A single whinny.', sec: 3.1 },
  snort: { file: 'sfx/horse_snort.mp3', name: 'Horse Snort', about: 'A single snort.', sec: 0.7 },
  hoof_walk: { file: 'sfx/horse_walk_path.mp3', name: 'Horse Walking', about: 'Steps on a trail, loops well.', sec: 47.1 },
  hoof_trot: { file: 'sfx/horse_trot.mp3', name: 'Horse Trotting', about: 'Medium hoofbeats, loops well.', sec: 13.9 },
  hoof_gallop: { file: 'sfx/horse_gallop_dirt.mp3', name: 'Horse Galloping', about: 'Fast hoofbeats on dirt, loops well.', sec: 13 },
  steps_gravel: { file: 'sfx/footsteps_gravel.mp3', name: 'Footsteps on Gravel', about: 'A person walking.', sec: 91.8 },
  run_grass: { file: 'sfx/running_tall_grass.mp3', name: 'Running on Grass', about: 'A person running through tall grass.', sec: 19.9 },
  wind_grass: { file: 'sfx/wind_tall_grass.mp3', name: 'Prairie Wind', about: 'Wind over tall grass.', sec: 85.2 },
  crickets: { file: 'sfx/countryside_night_crickets.mp3', name: 'Countryside Night', about: 'Crickets.', sec: 299.2 },
  crowd: { file: 'sfx/crowd_small_restaurant.mp3', name: 'Restaurant Crowd', about: 'People talking in a small room.', sec: 164.1, license: 'BigSoundBank.com, CC0.' },
  cowboy_sting: { file: 'music/cowboy_sting.mp3', name: 'Cowboy Stings', about: 'A few short western accents.', sec: 26.1, license: MACLEOD },
  in_the_west: { file: 'music/in_the_west.mp3', name: 'In The West', about: 'A short western theme.', sec: 23.1, license: MACLEOD },
  pale_rider: { file: 'music/pale_rider.mp3', name: 'Pale Rider', about: 'Tense, lonely, short.', sec: 27.7, license: MACLEOD },
  showdown: { file: 'music/showdown.mp3', name: 'Showdown', about: 'Tension before a duel.', sec: 73.1, license: MACLEOD },
  western_streets: { file: 'music/western_streets.mp3', name: 'Western Streets', about: 'A frontier town street, relaxed.', sec: 96, license: MACLEOD },
  smoking_gun: { file: 'music/smoking_gun.mp3', name: 'Smoking Gun', about: 'A confident western, 88 bpm.', sec: 188.2, license: MACLEOD },
  crossing_the_chasm: { file: 'music/crossing_the_chasm.mp3', name: 'Crossing the Chasm', about: 'A grand orchestral build, 100 bpm.', sec: 196.9, license: MACLEOD },
  lost_frontier: { file: 'music/lost_frontier.mp3', name: 'Lost Frontier', about: 'Wide and epic.', sec: 264.9, license: MACLEOD },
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
  gunshot: { name: 'Revolver Shot', play: [{ rec: 'revolver', gain: 0.9 }, { rec: 'rifle', gain: 0.35, delay: 0.02, rate: 0.9 }] },
  rifle: { name: 'Echoing Shot', play: [{ rec: 'rifle', gain: 0.9 }] },
  gunCock: { name: 'Revolver Cock', play: [{ rec: 'gun_cock', gain: 0.9 }] },
  horseWhinny: { name: 'Horse Whinny', play: [{ rec: 'neigh', gain: 0.8 }] },
  snort: { name: 'Horse Snort', play: [{ rec: 'snort', gain: 0.8 }] },
  doorSlam: { name: 'Door Slam', play: [{ rec: 'door_slam', gain: 0.8 }] },
  barnDoor: { name: 'Barn Door', play: [{ rec: 'barn_door', gain: 0.85 }] },
  impact: { name: 'Impact or Fall', play: [{ rec: 'door_slam', gain: 0.55, rate: 0.8 }] },
  trainWhistle: { name: 'Steam Train Whistle' },
  thunder: { name: 'Thunder or Dynamite' },
  punch: { name: 'Punch' },
  chime: { name: 'Town Bell' },
  bell: { name: 'Bel' },
  whistle: { name: 'Whistle' },
  click: { name: 'Click' },
  tap: { name: 'Knock' },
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
  frontier: { name: 'Frontier, calm', bpm: 84, rootHz: 146.83, notes: [0, 3, 5, 7, 10, 12, 10, 7] },
  ranch: { name: 'Ranch, warm', bpm: 96, rootHz: 196, notes: [0, 4, 7, 9, 12, 9, 7, 4] },
  chase: { name: 'Chase', bpm: 144, rootHz: 146.83, notes: [0, 0, 7, 10, 12, 10, 7, 5], pulse: true, dark: true },
  mystery: { name: 'Mystery', bpm: 72, rootHz: 130.81, notes: [0, 1, 5, 7, 8, 7, 5, 1], dark: true },
  saloon: { name: 'Saloon, ceria', bpm: 112, rootHz: 220, notes: [0, 4, 7, 11, 12, 9, 7, 4] },
  mine: { name: 'Mine, tense', bpm: 66, rootHz: 110, notes: [0, 3, 6, 7, 10, 7, 6, 3], dark: true },
  climax: { name: 'Climax', bpm: 152, rootHz: 164.81, notes: [0, 3, 7, 10, 12, 15, 12, 7], pulse: true, dark: true },
  epilogue: { name: 'Ending', bpm: 78, rootHz: 174.61, notes: [0, 4, 7, 12, 14, 12, 9, 7] },
} satisfies Record<string, Mood>;
export type MoodId = keyof typeof MOODS;
