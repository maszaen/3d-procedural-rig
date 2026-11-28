/**
 * dims.ts — Proporsi anatomi stickman 3D (meter): kepala bulat ikonik, badan kapsul padat berisi,
 *           tanpa pipa bahu/pinggul telanjang, kaki sejajar rapat (zero ngangkang), telapak huruf L tegas.
 *
 * Proporsi kartun (revisi): badan pendek bahu bulat-lebar, kepala duduk langsung di atas badan (tanpa leher
 * terlihat), pangkal lengan menempel di tepi atas bahu & batang lengan atas menyusur sisi badan.
 *
 * Sistem koordinat LOKAL badan:
 *   +x = kiri karakter, +y = atas, +z = depan karakter.
 *   Origin x,z = titik tanah tepat di bawah pinggul; y = tinggi dunia (absolut).
 */
export const DIM = {
  thigh: 0.45,
  shin: 0.45,
  /** panjang kaki total (pinggul → pergelangan) saat lurus penuh */
  L: 0.9,
  /** tinggi pergelangan kaki dari telapak bawah (tanah) */
  ankleH: 0.048,
  footLen: 0.16,
  /** 0 = tumit rata dengan belakang tulang kering (tidak nonjol ke belakang) */
  heelBack: 0,
  hipHalf: 0.078,
  /** pinggul → pangkal atas badan (badan terlihat = tutup bawah + torsoLen + tutup atas pipih) */
  torsoLen: 0.38,
  /** jari-jari badan (sisi lurus tegak, sama atas & bawah) */
  torsoR: 0.15,
  /** kepipihan badan depan-belakang (1 = bulat; < 1 = gepeng) */
  torsoDepth: 0.7,
  /** kepipihan badan kiri-kanan (lebar = 2·torsoR·torsoWidth; tetap > tebal agar tidak jadi lingkaran) */
  torsoWidth: 0.86,
  /** kepipihan tutup atas badan: kecil = puncak datar dengan sudut membulat (seperti referensi) */
  shoulderCapY: 0.25,
  /** sudut bahu ┐: batang lengan turun tepat di luar tepi badan */
  shoulderHalf: 0.151,
  /** tinggi sudut bahu relatif pangkal atas badan (negatif = di atas): kuk bahu menyusur puncak tepi badan */
  shoulderDrop: 0.045,
  upperArm: 0.3,
  foreArm: 0.28,
  /** jarak pangkal atas badan → dasar kepala; kecil = kepala menutupi puncak bahu (tanpa leher terlihat) */
  neck: 0.02,
  headR: 0.188,
  handR: 0.042,
  limbR: 0.028,
} as const;

/** Tinggi pinggul saat idle: telapak (0) + pergelangan + kaki lurus */
export const IDLE_HIP_H = DIM.ankleH + DIM.L;
