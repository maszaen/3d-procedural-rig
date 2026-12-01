import type { FaceStyle } from '../sim/faceView';
export interface Look {
  id: string; name: string; role: string; outfit: string;
  shirt: string; trim: string; pants: string; hair: string; skin: string; scale: number;
  face?: FaceStyle;
}
export const CAST: Look[] = [
  { id:'walt', name:'Walt', role:'Sheriff', outfit:'Rompi kulit, bintang kuningan, topi krem', shirt:'#d9cfb4', trim:'#7a4f30', pants:'#4a4038', hair:'#8d8a86', skin:'#eac3a0', scale:1.05,
    face:{mustache:'#7f7a75', brow:'#5d5853'} },
  { id:'eli', name:'Eli', role:'Deputi', outfit:'Kemeja merah, rompi hitam, lencana kecil', shirt:'#a8443a', trim:'#2f2b2d', pants:'#3d4a5c', hair:'#6b4630', skin:'#f1cfb0', scale:0.99,
    face:{freckles:true} },
  { id:'jack', name:'Jack', role:'Bandit', outfit:'Serba hitam, bandana merah, sabuk peluru', shirt:'#2f2c31', trim:'#9c2f2b', pants:'#2a2a30', hair:'#2b2422', skin:'#dbb08c', scale:1.04,
    face:{stubble:'rgba(60,45,40,0.55)', scar:true} },
  { id:'hank', name:'Hank', role:'Tukang pelana', outfit:'Celemek kulit dan pelana di bahu', shirt:'#c8b48a', trim:'#6e4426', pants:'#45403a', hair:'#7a4a2c', skin:'#e6bb96', scale:1.06,
    face:{beard:'#7a4a2c', brow:'#5a3420'} },
  { id:'clara', name:'Clara', role:'Peternak', outfit:'Kemeja kotak, jins, topi cokelat', shirt:'#b5543f', trim:'#e8d9b5', pants:'#3c5373', hair:'#a8673c', skin:'#f6d6b8', scale:0.97,
    face:{lashes:true} },
  { id:'abe', name:'Abe', role:'Penambang tua', outfit:'Baju lusuh, suspender, topi kempis', shirt:'#9c9583', trim:'#6a4b33', pants:'#5a5244', hair:'#e7e2d8', skin:'#e2b48f', scale:0.94,
    face:{beard:'#eeeae2', mustache:'#f6f3ec', brow:'#d8d3ca'} },
  { id:'billy', name:'Billy', role:'Loper koran', outfit:'Topi pet, kemeja garis, celana pendek', shirt:'#e6e0cf', trim:'#56708a', pants:'#5b4b3e', hair:'#c4813f', skin:'#fbdcc0', scale:0.82,
    face:{freckles:true} },
  { id:'moe', name:'Moe', role:'Bartender', outfit:'Kemeja putih, rompi, dasi kupu-kupu', shirt:'#f1ede4', trim:'#3c2c2a', pants:'#2f2a2b', hair:'#2e2523', skin:'#eec7a4', scale:1.02,
    face:{mustache:'#2e2523', handlebar:true} },
  { id:'rosa', name:'Rosa', role:'Penyanyi saloon', outfit:'Gaun merah, bulu di rambut', shirt:'#b3263a', trim:'#f2c14e', pants:'#b3263a', hair:'#3a2220', skin:'#f3cba9', scale:0.95,
    face:{lashes:true, lips:'#b3263a'} },
  { id:'doc', name:'Doc', role:'Dokter kota', outfit:'Jas gelap, topi bowler, kacamata', shirt:'#3b3f4a', trim:'#e9e4d8', pants:'#2d3038', hair:'#9a8f86', skin:'#f0d2b6', scale:1,
    face:{mustache:'#9a8f86'} },
  { id:'silas', name:'Silas Kane', role:'Pria Berjubah Hitam', outfit:'Jubah duster hitam panjang, topi pendeta lebar, syal merah tua', shirt:'#1d2028', trim:'#8c2222', pants:'#15171d', hair:'#1b191c', skin:'#dfc1a7', scale:1.06,
    face:{scar:true, stubble:'rgba(34,30,36,0.52)', brow:'#1b191c'} },
  { id:'vance', name:'Mayor Vance', role:'Walikota Blackwater', outfit:'Topi tinggi sutra, rompi beludru marun, rantai jam emas', shirt:'#6b1f2e', trim:'#d9a846', pants:'#262830', hair:'#7d7b82', skin:'#efcbb0', scale:1.04,
    face:{mustache:'#626066', handlebar:true, brow:'#4d4a50'} },
];
export const POSES = [
  'idle',
  'wave',
  'point',
  'listen',
  'cheer',
  'fold',
  'hips',
  'draw',
  'tip',
  'talk',
  'shrug',
  'handsUp',
  'hold',
  'handshake',
  'inspect',
  'lantern',
  'whisper',
  'shockBack',
  'badge',
] as const;
export type Gesture = typeof POSES[number];
export const GESTURES: Record<Gesture,string> = {
  idle:'Santai',
  wave:'Melambai',
  point:'Menunjuk',
  listen:'Mendengar',
  cheer:'Selebrasi',
  fold:'Tangan di depan',
  hips:'Tangan di pinggang',
  draw:'Siap cabut pistol',
  tip:'Sentuh topi',
  talk:'Menjelaskan',
  shrug:'Angkat bahu',
  handsUp:'Angkat tangan',
  hold:'Memegang',
  handshake:'Jabat tangan interaktif',
  inspect:'Memeriksa petunjuk',
  lantern:'Angkat lentera',
  whisper:'Berbisik rahasia',
  shockBack:'Tersentak kaget',
  badge:'Tunjukkan koin/lencana',
};
export const SOUNDS = {bell:'Bel', whistle:'Peluit', click:'Klik', tap:'Ketuk'};
export type Sound = keyof typeof SOUNDS;
