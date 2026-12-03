/**
 * actionConfig.ts — Parameter terpusat terkalibrasi biomekanika manusia nyata (tinggi karakter ~1.68 m):
 *                   Jump realistis (0.20–0.48 m, murni balistik gravitasi 9.81 m/s² tanpa boost udara game),
 *                   Edge Fall, Landing (Light / Heavy / Shoulder Roll / Fatal), Stumble, Ragdoll, & Revive.
 */
export interface ActionConfig {
  /** Selisih turun minimum (m) di bawah tinggi pijakan saat ini yang dianggap tepi jatuh (bukan anak tangga biasa). */
  ledgeDropThreshold: number;
  /** Toleransi waktu singkat (dtk) setelah lepas bibir tebing di mana input Jump masih diterima. */
  coyoteTime: number;
  /** Percepatan gravitasi bumi (m/s²). */
  gravity: number;
  /** Hambatan udara horizontal alami saat melayang (1/dtk). */
  airDrag: number;
  /** Koreksi sikap badan sangat halus di udara (m/s² — realistis, bukan air-strafe game). */
  airControlAccel: number;

  /** Durasi ancang-ancang tekuk lutut & dorong kaki di tanah sebelum lepas landas (dtk). */
  jumpAnticipation: number;
  /** Kecepatan vertikal lepas landas untuk lompatan ringan ~0.21 m (m/s). */
  jumpMinVelY: number;
  /** Kecepatan vertikal lepas landas maksimum atletis ~0.48 m (m/s). */
  jumpMaxVelY: number;
  /** Jendela tahan tombol SAAT MASIH MENAPAK (antisipasi) untuk mengatur kedalaman tolakan (dtk). */
  jumpHoldWindow: number;
  /** Tambahan dorongan horizontal tolakan kaki saat melompat sambil berlari (m/s). */
  jumpForwardBoost: number;

  /**
   * Jarak jatuh aktual = (puncak Y kaki selama di udara) − (tinggi tanah saat mendarat).
   * BUKAN tinggi platform absolut (Aturan #4)!
   */
  heavyLandMinFall: number;
  /** Kecepatan maju minimum (m/s) agar pendaratan menengah otomatis diredam lewat Shoulder Roll. */
  rollMinHorizSpeed: number;
  /** Jarak jatuh aktual minimum (m) yang memicu Ragdoll saat menghantam tanah (Aturan #4). */
  ragdollMinFall: number;
  /** Jarak jatuh aktual minimum (m) yang dianggap fatal (tetap terkapar sampai di-revive manual / autoFatal). */
  fatalMinFall: number;

  /** Ambang impuls kecepatan (m/s) senggolan di darat → Stumble / Hit Reaction tanpa ragdoll (Aturan #5). */
  stumbleImpulseMin: number;
  /** Ambang impuls kecepatan (m/s) tabrakan keras di darat → Ragdoll (Aturan #1 & #5). */
  ragdollImpulseMin: number;
  /** Ambang impuls tabrakan saat sedang melompat/di udara → Ragdoll menang mutlak (Aturan #3). */
  airCollisionImpulseMin: number;
  /** Ambang kecepatan normal menghantam dinding padat hingga terpental ragdoll (m/s). */
  wallSlamSpeedMin: number;

  /** Kekakuan batas sendi anatomis ragdoll (0.5 .. 1.0). */
  ragdollJointStiffness: number;
  /** Redaman kecepatan sendi ragdoll per detik. */
  ragdollDamping: number;
  /** Kecepatan maksimum partikel (m/s) agar ragdoll dinyatakan sudah diam/tenang. */
  ragdollSettleSpeed: number;
  /** Lama ragdoll tenang di tanah sebelum mulai bangkit (dtk). */
  autoReviveDelay: number;
  /** Apakah ragdoll otomatis bangkit kembali setelah tenang (untuk non-fatal). */
  autoRevive: boolean;
  /** Apakah jatuh fatal juga otomatis bangkit setelah jeda lebih lama. */
  autoReviveFatal: boolean;
  /** Batas waktu maksimum ragdoll sebelum paksa dianggap tenang (anti-stuck di lereng curam, dtk). */
  ragdollMaxDuration: number;
  /** Durasi animasi prosedural bangkit berdiri 4-tahap dari ragdoll (dtk). */
  reviveDuration: number;
}

export const DEFAULT_ACTION_CONFIG: ActionConfig = {
  ledgeDropThreshold: 0.55,
  coyoteTime: 0.08,
  gravity: 9.81,
  airDrag: 0.12,
  airControlAccel: 0.85,

  // Lompatan manusia atletis realistis (tinggi karakter 1.68 m):
  // vy = 2.22 m/s → lompat ringan ~0.25 m; vy = 3.86 m/s → box-jump manusia ~0.76 m (naik teras sedang +0.54..0.72 m mulus, blok tinggi >=1.05 m tetap 100% terhalang!)
  jumpAnticipation: 0.17,
  jumpMinVelY: 2.22,
  jumpMaxVelY: 3.86,
  jumpHoldWindow: 0.14,
  jumpForwardBoost: 0.45,

  heavyLandMinFall: 1.35,
  rollMinHorizSpeed: 2.35,
  ragdollMinFall: 3.15,
  fatalMinFall: 6.8,

  stumbleImpulseMin: 1.8,
  ragdollImpulseMin: 4.5,
  airCollisionImpulseMin: 0.7,
  wallSlamSpeedMin: 9.5,

  ragdollJointStiffness: 0.55,
  ragdollDamping: 0.45,
  ragdollSettleSpeed: 0.18,
  autoReviveDelay: 0.75,
  autoRevive: true,
  autoReviveFatal: false,
  ragdollMaxDuration: 8.0,
  reviveDuration: 1.55,
};
