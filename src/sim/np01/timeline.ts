/**
 * np01/timeline.ts — Satu sumber waktu Scene 1 "The Brain Is Not Fixed" (detik film, 24 fps).
 * Alur kontinu satu kamera: ruang keluarga → pianis → kepala X-ray → otak (korteks motorik menyala per not)
 * → menembus girus presentral → kolom neuron → sinaps (terbentuk / menguat / melemah) → jaringan menata ulang
 * → kembali keluar ke ruang → judul.
 */

export const NP01_MAP_ID = 'np01_brain';
export const NP01_S01_ID = 'np01_s01_not_fixed';

/** Jadwal VO rencana (akan diganti waktu MP3 ElevenLabs saat diimpor). */
export const NP01_S01_VO: Array<{ t: number; text: string }> = [
  { t: 0.0, text: 'Most people think the human brain is something that develops during childhood, reaches maturity, and eventually stays the same.' },
  { t: 7.3, text: "But that's not entirely true." },
  { t: 9.4, text: 'Every time you learn something new, practice a skill, or experience something unfamiliar, your brain can physically change.' },
  { t: 16.7, text: 'Connections between neurons strengthen.' },
  { t: 19.2, text: 'Others weaken.' },
  { t: 20.6, text: 'Entire networks reorganize.' },
  { t: 22.9, text: 'Your brain is not a static machine. It is constantly adapting.' },
];

export const S01 = {
  duration: 36.0,
  /* ruang → kepala */
  xray0: 7.3,
  xray1: 8.7,
  /* otak: korteks motorik menyala mengikuti not */
  motor0: 8.6,
  /* menyelam ke girus presentral */
  diveStart: 11.8,
  /** kamera melewati pia (permukaan korteks) */
  microIn: 13.5,
  inputLearn: 13.9,
  inputPractice: 14.3,
  inputUnfamiliar: 14.75,
  /* sinaps hero */
  takeB: 14.6,
  spineGrow0: 15.0,
  spineGrow1: 16.5,
  firstTransmit: 16.55,
  strengthen0: 16.8,
  strengthen1: 18.6,
  weaken0: 19.2,
  weaken1: 20.4,
  /* tarik mundur */
  takeC: 20.5,
  rerouteA1: 21.0,
  rerouteB0: 21.6,
  cortexOut: 24.2,
  headOut: 26.4,
  xrayOff0: 27.4,
  xrayOff1: 29.0,
  title0: 28.6,
  title1: 35.2,
} as const;

export const NP01_S02_ID = 'np01_s02_meet_neurons';
/** Scene 2 "Meet the Neurons": lab → mikroskop → irisan Golgi → neuron → sinaps nano → kembali ke lab. */
export const NP01_S02_VO: Array<{ t: number; text: string }> = [
  { t: 0.0, text: 'To understand how the brain changes, we first need to understand what it is made of.' },
  { t: 6.0, text: 'The brain contains billions of neurons. These specialized cells communicate with one another through electrical and chemical signals.' },
  { t: 21.6, text: 'Each neuron has structures that receive information, process it, and transmit signals to other cells.' },
  { t: 36.0, text: 'Imagine two neurons trying to communicate with each other. This is what happens when an electrical signal reaches the end of one neuron.' },
];
export const S02 = {
  duration: 70,
  /** kamera tiba di atas slide & mulai menyelam */
  diveSlide: 14.0,
  /** masuk ke dalam irisan */
  inSection: 17.2,
  /** Golgi → visualisasi */
  stain0: 21.4,
  stain1: 23.2,
  /** dendrit menerima (gelombang ke soma), soma memproses (+1.35 s) */
  recv: 22.6,
  /** demo "transmit" (axon) */
  ap1: 26.2,
  /** potensial aksi utama menuju terminal (kalimat 4) */
  ap2: 39.6,
  /** rakitan nano tampil */
  nano0: 44.2,
  nano1: 57.0,
  /** tarik mundur keluar irisan */
  outSection: 60.5,
  /** ilmuwan bersandar & menoleh ke tabung */
  lookBack0: 61.5,
  lookBack1: 63.5,
  title0: 64.5,
} as const;
