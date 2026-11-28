export interface Look {
  id: string; name: string; role: string; outfit: string;
  shirt: string; trim: string; pants: string; hair: string; skin: string; scale: number;
}

export const CAST: Look[] = [
  { id:'nara', name:'Nara', role:'Fotografer', outfit:'Kemeja lapangan dan kamera', shirt:'#437f78', trim:'#ede0b8', pants:'#343f48', hair:'#69494d', skin:'#f3d8bb', scale:0.99 },
  { id:'bayu', name:'Bayu', role:'Kondektur', outfit:'Seragam biru, topi dan pin kuningan', shirt:'#334c64', trim:'#f1bc69', pants:'#313643', hair:'#61514d', skin:'#ecd0b1', scale:1.05 },
  { id:'ari', name:'Ari', role:'Kurir', outfit:'Jaket jingga dan tas selempang', shirt:'#ca623e', trim:'#ffe1a6', pants:'#384650', hair:'#ac8a72', skin:'#fff3dc', scale:0.98 },
  { id:'sari', name:'Sari', role:'Barista', outfit:'Kemeja linen dan celemek', shirt:'#ebe1cd', trim:'#895446', pants:'#50403d', hair:'#634752', skin:'#ffe5c9', scale:0.95 },
  { id:'dimas', name:'Dimas', role:'Mekanik', outfit:'Baju kerja dan overall denim', shirt:'#c4bda5', trim:'#46677a', pants:'#3c5163', hair:'#66514e', skin:'#dcb89b', scale:1.04 },
  { id:'luna', name:'Luna', role:'Musisi', outfit:'Sweater plum dan headphone', shirt:'#976c9a', trim:'#f3c3a3', pants:'#393348', hair:'#61465e', skin:'#fff0df', scale:0.98 },
  { id:'tio', name:'Tio', role:'Pelari', outfit:'Jersey garis dan ikat kepala', shirt:'#377c98', trim:'#e4e88a', pants:'#293e59', hair:'#745856', skin:'#e9bf97', scale:1.02 },
  { id:'mira', name:'Mira', role:'Ilustrator', outfit:'Baret dan syal merah', shirt:'#e9cd93', trim:'#a14847', pants:'#535d5b', hair:'#bc8c79', skin:'#ffe9cc', scale:0.96 },
  { id:'raka', name:'Raka', role:'Pendaki', outfit:'Parka, kupluk dan ransel', shirt:'#657c50', trim:'#e1a667', pants:'#484a3b', hair:'#766457', skin:'#e1bd9f', scale:1.06 },
  { id:'ayu', name:'Ayu', role:'Peneliti', outfit:'Jas lapangan dan kacamata', shirt:'#e3e8d9', trim:'#507974', pants:'#445366', hair:'#685763', skin:'#fae5ca', scale:1 },
];
export const POSES = ['idle', 'wave', 'point', 'listen', 'cheer', 'fold'] as const;
export type Gesture = typeof POSES[number];
export const GESTURES: Record<Gesture,string> = {idle:'Santai',wave:'Melambai',point:'Menunjuk',listen:'Mendengar',cheer:'Selebrasi',fold:'Tangan di depan'};
export const SOUNDS = {bell:'Bel peron', whistle:'Peluit', click:'Rana kamera', tap:'Ketuk'};
export type Sound = keyof typeof SOUNDS;
