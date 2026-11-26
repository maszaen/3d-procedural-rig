/**
 * dims.ts — Proporsi anatomi stickman 3D (meter): kepala bulat ikonik, badan kapsul padat berisi,
 *           tanpa pipa bahu/pinggul telanjang, kaki sejajar rapat (zero ngangkang), telapak huruf L tegas.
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
  torsoLen: 0.48,
  torsoR: 0.145,
  /** Lebar bahu > radius torso + lengan, supaya lengan yang menggantung tidak menembus badan */
  shoulderHalf: 0.19,
  shoulderDrop: 0.065,
  upperArm: 0.31,
  foreArm: 0.29,
  neck: 0.025,
  headR: 0.21,
  handR: 0.042,
  limbR: 0.028,
} as const;

/** Tinggi pinggul saat idle: telapak (0) + pergelangan + kaki lurus */
export const IDLE_HIP_H = DIM.ankleH + DIM.L;
