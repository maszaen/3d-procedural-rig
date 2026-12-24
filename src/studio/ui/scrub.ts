/**
 * Menggeser angka tanpa batas layar. Kursornya tersembunyi, jadi yang terasa hanya nilainya:
 *
 *  - Kepekaan mengikuti rentang nilainya, bukan lebar kotaknya. Dengan tangan santai seluruh rentang ditempuh sekitar
 *    1200 piksel, pelan dua kali lebih teliti, dan sapuan cepat sampai dua setengah kali lebih jauh.
 *  - Rentang yang ujungnya jauh dari nilai yang biasa dipakai (lensa, jarak, aperture) digeser menurut perbandingan:
 *    makin kecil nilainya makin halus.
 *  - Bilangan bulat dan langkah kasar berganti paling lambat tiap 16 piksel.
 *  - Yang terkumpul tidak pernah melewati batas. Mentok lalu berbalik arah langsung terasa, tanpa jarak kosong.
 *  - Lompatan palsu dari sistem saat kursor dikunci diabaikan.
 */
export interface ScrubScale {
  min: number;
  max: number;
  /** Pembulatan terkecil. */
  step: number;
  /** Boleh melewati min dan max (posisi dunia dan sejenisnya). */
  free?: boolean;
  /** Nilai per piksel, untuk yang tidak punya rentang. */
  perPx?: number;
  /** Mulai dari nilai sebesar ini gesernya menurut perbandingan. Untuk rentang mulai 0 yang ujungnya jarang dipakai. */
  soft?: number;
}

/** Piksel untuk seluruh rentang, piksel paling banyak untuk satu langkah, langkah paling banyak dalam satu piksel. */
const LONG = 1200, PER_STEP = 16, PER_PX = 8;
/** Batas atas sejauh ini dari batas bawahnya: geser menurut perbandingan. */
const RATIO = 12;

/** Geser menurut perbandingan: titik nolnya digeser sebesar `soft`, laju = perubahan log per piksel. */
function ratio({ min, max, free, perPx, soft }: ScrubScale) {
  if (free || perPx !== undefined || (soft === undefined && !(min > 0 && max / min >= RATIO))) return null;
  const from = soft ?? 0;
  return { from, rate: Math.log((max + from) / (min + from)) / LONG };
}

/** Nilai per piksel dengan kecepatan tangan biasa. */
export function perPixel(value: number, scale: ScrubScale): number {
  const { min, max, step, perPx } = scale, log = ratio(scale), span = max - min;
  if (log) return (Math.max(min, Math.min(max, value)) + log.from) * log.rate;
  if (perPx !== undefined) return perPx;
  if (!(span < 1e5)) return step / 2;
  return Math.min(step * PER_PX, span / Math.min(LONG, (span / step) * PER_STEP));
}

/** Pengali menurut kecepatan (piksel per milidetik). Pelan = lebih teliti, kecuali langkahnya memang sudah kasar:
 *  `grain` = piksel per langkah. */
export function reach(speed: number, grain = 1): number {
  if (speed >= 0.4) return Math.min(2.5, 1 + Math.max(0, speed - 2) * 0.5);
  const slow = 0.5 + 0.5 * Math.max(0, Math.min(1, (grain - 2) / 6));
  return slow + ((1 - slow) * speed) / 0.4;
}

/** Angka bulat terdekat ke bawah dari 1, 2, 5, 10, 20, 50, ... */
export function nice(v: number): number {
  const w = Math.max(1e-9, v) * (1 + 1e-6), ten = 10 ** Math.floor(Math.log10(w)), n = w / ten;
  return ten * (n >= 5 ? 5 : n >= 2 ? 2 : 1);
}
/** Satu langkah untuk klik panah dan Ctrl+roda: terasa, tapi tidak pernah lebih kecil dari pembulatannya. Yang bernilai
 *  bulat (frame, jumlah) selalu satu. */
export const nudge = (value: number, scale: ScrubScale) =>
  scale.step >= 1 && !ratio(scale) ? scale.step : Math.max(scale.step, nice(perPixel(value, scale) * 12));
/** Kisi besar untuk Ctrl+seret. */
export const notch = (value: number, scale: ScrubScale) => Math.max(scale.step, nice(perPixel(value, scale) * 60));

export class Scrub {
  private speed = 0.4;
  /** Sedang mentok di batas atas (1) atau bawah (-1). */
  private edge = 0;

  /** `at` = nilai yang terkumpul, belum dibulatkan. */
  constructor(public at: number, private time: number) {}

  /** Mouse bergerak `dx` piksel. Hasil: nilai baru, belum dibulatkan. */
  move(dx: number, time: number, scale: ScrubScale, fine = 1): number {
    const { min, max, step, free } = scale, size = Math.abs(dx), speed = size / Math.max(4, time - this.time);
    this.time = time;
    // Tangan mempercepat bertahap. Loncatan ratusan piksel dalam sekejap berasal dari kursor yang dipindah sistem.
    if (size > 160 && speed > 10 && speed > 6 * (this.speed + 0.5)) return this.at;
    this.speed += (speed - this.speed) * 0.4;
    if (this.edge && this.at === (this.edge > 0 ? max : min)) {
      if (dx * this.edge >= 0) return this.at;
      // Berbalik dari batas: angkanya langsung ikut, juga yang bernilai bulat.
      this.at -= this.edge * Math.min(step * fine * 0.4, (max - min) / 4);
    }
    this.edge = 0;
    const log = ratio(scale), per = perPixel(this.at, scale), px = dx * reach(this.speed, step / per) * fine;
    this.at = log ? (Math.max(min, this.at) + log.from) * Math.exp(px * log.rate) - log.from : this.at + px * per;
    if (!free && (this.at >= max || this.at <= min)) {
      this.edge = this.at >= max ? 1 : -1;
      this.at = this.edge > 0 ? max : min;
    }
    return this.at;
  }
}

/** Berapa satuan `movementX` dalam satu piksel halaman. Tergantung versi browser dan sistemnya: piksel halaman (1) atau
 *  piksel layar (1,5 di layar 150%). Mana yang berlaku diukur dari gerakan mouse biasa sebelum kursornya dikunci. */
export function movementUnit(): number {
  const screen = window.devicePixelRatio || 1, seen = gone > 60 ? told / gone : 1;
  return Math.abs(seen - screen) < Math.abs(seen - 1) ? screen : 1;
}
let told = 0, gone = 0, last: number | null = null;
if (typeof window !== 'undefined')
  window.addEventListener(
    'pointermove',
    (e) => {
      const free = !document.pointerLockElement, dx = free && last !== null ? Math.abs(e.clientX - last) : 0;
      last = free ? e.clientX : null;
      // Kursor yang dipindah program lain tidak ikut diukur.
      if (!dx || dx > 300 || (dx > 3 && !e.movementX)) return;
      told = told * 0.99 + Math.abs(e.movementX);
      gone = gone * 0.99 + dx;
    },
    { capture: true, passive: true }
  );
