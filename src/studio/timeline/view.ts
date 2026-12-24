/** Paling dekat: tiga frame memenuhi lebar layar. */
export const CLOSEST = 3;

/** Rentang waktu yang terlihat di timeline. Semua baris, ruler, dan Graph Editor memakai rentang yang sama. */
export class TimelineView {
  f0 = 0;
  f1 = 240;
  private duration = 240;
  private whole = true;

  constructor(private readonly changed: () => void) {}

  /** Panjang scene berubah atau scene lain dibuka. Tampilan penuh tetap penuh. */
  setDuration(d: number, scene: string) {
    if (d === this.duration && scene === this.scene) return;
    const other = scene !== this.scene;
    this.duration = d;
    this.scene = scene;
    if (other || this.whole) this.set(...this.all(), true);
    else this.set(this.f0, this.f1);
  }
  private scene = '';

  /** Sedikit ruang di kedua ujung supaya key di frame 0 dan frame akhir mudah dipegang. */
  private all(): [number, number] {
    const pad = Math.max(1, this.duration * 0.012);
    return [-pad, this.duration + pad];
  }

  get span() {
    return this.f1 - this.f0;
  }
  get isWhole() {
    return this.whole;
  }
  /** Berapa kali diperbesar dibanding tampilan penuh. */
  get zoom() {
    const [a, b] = this.all();
    return (b - a) / this.span;
  }
  get maxZoom() {
    const [a, b] = this.all();
    return (b - a) / CLOSEST;
  }

  private set(f0: number, f1: number, whole = false) {
    const [a, b] = this.all(), full = b - a;
    const span = Math.min(full, Math.max(CLOSEST, f1 - f0));
    const at = Math.max(a, Math.min(b - span, f0));
    this.f0 = at;
    this.f1 = at + span;
    this.whole = whole || span >= full * 0.999;
  }

  fit() {
    this.set(...this.all(), true);
    this.changed();
  }
  show(f0: number, f1: number) {
    const pad = Math.max(2, (f1 - f0) * 0.05);
    this.set(f0 - pad, f1 + pad);
    this.changed();
  }
  /** `factor` < 1 memperbesar. Frame yang ditunjuk tetap di tempatnya di layar. */
  zoomAt(frame: number, factor: number) {
    const span = Math.min(this.all()[1] - this.all()[0], Math.max(CLOSEST, this.span * factor));
    const t = (Math.max(this.f0, Math.min(this.f1, frame)) - this.f0) / this.span;
    this.set(frame - t * span, frame - t * span + span);
    this.changed();
  }
  setZoom(z: number, around: number) {
    this.zoomAt(around, this.zoom / Math.max(1, z));
  }
  pan(frames: number) {
    this.set(this.f0 + frames, this.f1 + frames);
    this.changed();
  }
  moveTo(f0: number, f1 = f0 + this.span) {
    this.set(f0, f1);
    this.changed();
  }
  /** Saat diputar: balik halaman begitu playhead keluar layar. */
  follow(frame: number): boolean {
    if (this.whole || (frame >= this.f0 && frame <= this.f1)) return false;
    this.set(frame - this.span * 0.05, frame + this.span * 0.95);
    this.changed();
    return true;
  }

  /** Posisi frame 0..1 di lebar timeline. */
  x(frame: number) {
    return (frame - this.f0) / this.span;
  }
  sees(f0: number, f1 = f0) {
    return f1 >= this.f0 && f0 <= this.f1;
  }
}

/** Jarak garis ruler yang enak dibaca: frame, detik, atau menit, tergantung perbesaran. */
export function rulerStep(framesPerPx: number, fps: number, minPx = 62): number {
  const want = framesPerPx * minPx;
  const steps = [1, 2, 5, fps / 4, fps / 2, fps, fps * 2, fps * 5, fps * 10, fps * 15, fps * 30, fps * 60, fps * 120, fps * 300].filter((s) => Number.isInteger(s));
  return steps.find((s) => s >= want) ?? fps * 600;
}
