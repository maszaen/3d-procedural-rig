/**
 * np01/timeline.ts — Satu sumber waktu Scene 1 "The Brain Is Not Fixed" (detik film, 24 fps).
 * Alur kontinu satu kamera: ruang keluarga → pianis → kepala X-ray → otak (korteks motorik menyala per not)
 * → menembus girus presentral → kolom neuron → sinaps (terbentuk / menguat / melemah) → jaringan menata ulang
 * → kembali keluar ke ruang → judul.
 */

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
