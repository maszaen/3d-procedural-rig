/**
 * Render film ke MP4, bingkai demi bingkai tanpa jam layar.
 *
 *   1. Tiap putaran engine, playhead dipaku ke bingkai berikutnya. Simulasi panggung memakai ketelitian penuh, jadi
 *      gambarnya sama dengan saat film diputar berurutan.
 *   2. Gambar 3D-nya dibuat lebih besar dari hasilnya, lalu dikecilkan ke kanvas hasil (letterbox + subtitle): semua tepi
 *      halus. Tiap gambar dikirim ke server/encoder.ts. Bingkai yang sama ditahan selama antreannya penuh.
 *   3. Keadaan suara tiap bingkai ikut dicatat. Setelah gambar selesai, suara tiap scene dicampur pemutar yang sama
 *      dengan Studio (src/sound/film.ts) dan dikodekan jadi satu AAC.
 *   4. server/render.ts menyusun keduanya jadi satu MP4 di tempat yang dipilih user.
 */
import { AudioBufferSource, BufferTarget, Mp4OutputFormat, Output } from 'mediabunny';
import { ASPECTS } from '../sim/engine';
import { FilmSound, type SoundFrame } from '../sound/film';
import type { RigmoProject } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import { FPS, lineFrames, subtitleAt, type Line } from './scene';
import { FILM_FONT } from '../graphics/font';

export interface FilmRenderOptions {
  /** Nama job, juga folder hasilnya kalau `out` kosong (`renders/<job>/`). Huruf, angka, `_`, `-`. */
  job: string;
  /** File hasil, dari dialog Simpan aplikasi desktop. */
  out?: string;
  /** Ukuran video output. Default 1920×1080. */
  width?: number;
  height?: number;
  /** `all` = seluruh scene di file, `current` = hanya scene aktif. */
  scope?: 'all' | 'current';
  /** Hanya bingkai [dari, sampai) di scene aktif. */
  range?: [number, number];
  /** Burn-in subtitle ke video. Default true. */
  burnSubtitles?: boolean;
  /** Digambar lebih besar lalu dikecilkan. Default true. */
  smooth?: boolean;
}

export type FilmRenderState = 'rendering' | 'audio' | 'encoding' | 'done' | 'error' | 'cancelled';

const SAMPLE_RATE = 48000, AAC = { codec: 'aac' as const, bitrate: 256_000 };
/** Gambar 3D paling besar 4K. Lebih dari itu berat untuk kartu grafis. */
const LARGEST = 3840 * 2160;
/** Gambar yang boleh menunggu dikirim. */
const QUEUE = 4;

export class FilmRenderJob {
  state: FilmRenderState = 'rendering';
  message = '';
  readonly projects: RigmoProject[];
  readonly total: number;
  /** Offset frame absolut scene pertama job di dalam film (untuk grid musik global). */
  private absStartFrame = 0;
  readonly width: number;
  readonly height: number;
  pIdx = 0;
  frame: number;
  private readonly first: number;
  private readonly last: number;
  /** Tempat hasilnya, diketahui setelah mulai. */
  out = '';
  globalIndex = 0;
  /** Menyerahkan satu gambar jadi. Kosong = belum siap. */
  private take: ((frame: VideoFrame, index: number) => void) | null = null;
  private queued = 0;
  /** Hanya dipakai kalau pengode di server tidak bisa dijalankan. */
  private encoder: VideoEncoder | null = null;
  private uploadChain: Promise<void> = Promise.resolve();
  private uploadError: string | null = null;
  private sound: SoundFrame[] = [];
  private outCanvas: HTMLCanvasElement;
  private out2d: CanvasRenderingContext2D;
  private startedAt = performance.now();
  private listeners = new Set<() => void>();

  constructor(
    private session: RigmoSession,
    readonly opts: FilmRenderOptions
  ) {
    const all = session.file.projects;
    this.projects = opts.scope === 'current' || opts.range ? [session.project] : [...all];
    [this.first, this.last] = opts.range ?? [0, Infinity];
    this.frame = this.first;
    this.total = this.projects.reduce((acc, p) => acc + Math.min(p.duration, this.last) - this.first, 0);
    for (const p of all) {
      if (p.id === this.projects[0]?.id) break;
      this.absStartFrame += p.duration;
    }
    const portrait = this.projects[0]?.cinematography.aspect === '9:16';
    this.width = opts.width ?? (portrait ? 1080 : 1920);
    this.height = opts.height ?? (portrait ? 1920 : 1080);
    this.outCanvas = document.createElement('canvas');
    this.outCanvas.width = this.width;
    this.outCanvas.height = this.height;
    this.out2d = this.outCanvas.getContext('2d')!;
    this.out2d.imageSmoothingQuality = 'high';
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  get active() {
    return this.state === 'rendering';
  }

  get project(): RigmoProject {
    return this.projects[this.pIdx];
  }

  /** Ukuran area 3D (letterbox bila aspect scene lebih lebar dari output). */
  innerSize(): { w: number; h: number } {
    const ar = ASPECTS[this.project.cinematography.aspect] ?? this.width / this.height;
    if (ar > this.width / this.height + 1e-3) return { w: this.width, h: Math.round(this.width / ar / 2) * 2 };
    return { w: this.width, h: this.height };
  }

  /** Ukuran gambar 3D sebelum dikecilkan. */
  drawSize(): { w: number; h: number } {
    const { w, h } = this.innerSize(), k = this.opts.smooth === false ? 1 : Math.max(1, Math.min(2, Math.sqrt(LARGEST / (w * h))));
    return { w: Math.round((w * k) / 2) * 2, h: Math.round((h * k) / 2) * 2 };
  }

  get progress() {
    return this.total ? this.globalIndex / this.total : 1;
  }

  get etaSec() {
    const el = (performance.now() - this.startedAt) / 1000;
    const p = this.progress;
    return p > 0.002 ? (el / p) * (1 - p) : 0;
  }

  async start() {
    // Ketahuan sekarang, bukan setelah semua gambar selesai dirender.
    const lost = (await Promise.all(this.projects.map((p) => new FilmSound().load(p)))).flat();
    if (lost.length) throw new Error('Could not open the audio recording: ' + [...new Set(lost)].join(', '));
    const { out, raw } = (await (await this.send('start', { w: String(this.width), h: String(this.height), fps: String(FPS) }, this.opts.out ?? '')).json()) as { out: string; raw: boolean };
    this.out = out;
    const { w, h } = this.drawSize(), drawn = `Drawing at ${w}×${h}`;
    if (raw) {
      this.take = (frame) => this.sendPicture(frame);
      this.message = drawn;
    } else {
      try {
        this.message = `${drawn}, encoding with ${await this.openVideoEncoder()}`;
      } catch (e) {
        this.drop();
        throw e;
      }
    }
    this.startedAt = performance.now();
  }

  /** Gambar mentah ke server/encoder.ts, berurutan. */
  private sendPicture(frame: VideoFrame) {
    const data = this.spare.pop() ?? new Uint8Array(this.width * this.height * 4), read = frame.copyTo(data, { format: 'RGBA' }).finally(() => frame.close());
    // Kesalahannya ditangani di antrean bawah, setelah gambar sebelumnya selesai dikirim.
    read.catch(() => undefined);
    this.upload(async () => {
      await read;
      await this.send('frame', {}, data);
      this.spare.push(data);
    });
  }
  /** Wadah gambar yang sudah terkirim, dipakai lagi. */
  private spare: Uint8Array<ArrayBuffer>[] = [];

  private upload(work: () => Promise<void>) {
    this.queued++;
    this.uploadChain = this.uploadChain
      .then(() => (this.uploadError ? undefined : work()))
      .catch((e) => void (this.uploadError ??= e instanceof Error ? e.message : String(e)))
      .finally(() => void this.queued--);
  }

  /** H.264 dari pengode browser ini, dikirim jadi. */
  private async openVideoEncoder(): Promise<string> {
    if (typeof VideoEncoder === 'undefined') throw new Error('The video encoder could not start. Run npm install, then try again.');
    const base = { width: this.width, height: this.height, bitrate: Math.round(9e6 * Math.max(0.5, (this.width * this.height) / (1920 * 1080)) ** 0.85), framerate: FPS };
    let config: VideoEncoderConfig | null = null;
    for (const codec of ['avc1.640033', 'avc1.640028', 'avc1.4D0028', 'avc1.42E028']) {
      for (const hw of ['prefer-hardware', 'no-preference'] as const) {
        const c: VideoEncoderConfig = { ...base, codec, hardwareAcceleration: hw };
        if ((await VideoEncoder.isConfigSupported(c)).supported) {
          config = c;
          break;
        }
      }
      if (config) break;
    }
    if (!config) throw new Error('No H.264 encoder is available in this browser.');
    const encoder = (this.encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const buf = new Uint8Array(chunk.byteLength), info = meta?.decoderConfig;
        chunk.copyTo(buf);
        // Kirim berurutan: di disk gambarnya ditulis bersambungan.
        this.upload(async () => {
          if (info) await this.send('config', {}, JSON.stringify({ ...info, description: base64(info.description!) }));
          await this.send('chunk', { at: String(chunk.timestamp / 1e6), key: chunk.type === 'key' ? '1' : '0' }, buf);
        });
      },
      error: (e) => this.fail('VideoEncoder: ' + e.message),
    }));
    encoder.configure(config);
    this.take = (frame, index) => {
      encoder.encode(frame, { keyFrame: index % (FPS * 2) === 0 });
      frame.close();
    };
    return `${config.codec} (${config.hardwareAcceleration})`;
  }

  private async send(step: string, query: Record<string, string>, body: BodyInit) {
    const r = await fetch(`/__rigmo_render/${step}?${new URLSearchParams({ job: this.opts.job, ...query })}`, { method: 'POST', body });
    if (!r.ok) throw new Error(((await r.json()) as { error?: string }).error ?? `render ${step}`);
    return r;
  }

  /** Bahan yang sudah terkirim tidak dipakai lagi. */
  private drop() {
    void this.send('cancel', {}, '').catch(() => {});
    try {
      this.encoder?.close();
    } catch {
      // sudah ditutup
    }
  }

  cancel() {
    if (this.state === 'rendering' || this.state === 'audio') {
      this.drop();
      this.state = 'cancelled';
      this.message = 'Render cancelled.';
      this.emit();
    }
  }

  /** Dipanggil di awal `beforeFrame`: paku playhead ke frame job saat ini. */
  applyPlayhead() {
    const s = this.session;
    if (s.file.activeProjectId !== this.project.id) {
      s.file.activeProjectId = this.project.id;
      s.selectedCameraId = this.project.cinematography.cameras[0]?.id ?? null;
    }
    s.playing = false;
    s.studioMode = 'animate';
    s.viewMode = 'viewfinder';
    s.exactFrame = this.frame;
  }

  /** Dipanggil setelah simulasi panggung maju ke frame ini. */
  recordSound(frame: SoundFrame) {
    this.sound[this.globalIndex] = frame;
  }

  private compose(canvas: HTMLCanvasElement) {
    const g = this.out2d;
    const { w, h } = this.innerSize();
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.width, this.height);
    const top = Math.round((this.height - h) / 2);
    g.drawImage(canvas, 0, top, w, h);
    if (this.opts.burnSubtitles === false) return;
    const text = subtitleAt(this.project, this.frame)?.text;
    if (text) drawSubtitle(g, text, this.width, this.height, top + h);
  }

  /** Dipanggil tepat setelah engine menggambar frame. */
  onAfterRender(canvas: HTMLCanvasElement) {
    if (this.state !== 'rendering' || !this.take) return;
    if (this.uploadError) {
      this.fail(this.uploadError);
      return;
    }
    // Antrean penuh: frame yang sama dirender ulang, tidak ditangkap.
    if (this.queued + (this.encoder?.encodeQueueSize ?? 0) >= QUEUE) return;
    this.compose(canvas);
    const idx = this.globalIndex;
    this.take(new VideoFrame(this.outCanvas, { timestamp: Math.round((idx * 1e6) / FPS), duration: Math.round(1e6 / FPS) }), idx);
    this.advance();
  }

  private advance() {
    if (this.state !== 'rendering') return;
    this.globalIndex++;
    this.frame++;
    if (this.frame >= Math.min(this.project.duration, this.last)) {
      this.frame = 0;
      this.pIdx++;
    }
    if (this.pIdx >= this.projects.length) {
      this.state = 'audio';
      this.message = 'Finishing the video and rendering audio…';
      this.emit();
      void this.finish();
      return;
    }
    if (this.globalIndex % 12 === 0) this.emit();
  }

  /** Suara semua scene, disambung jadi satu AAC. */
  private async voice(): Promise<ArrayBuffer> {
    // Selalu pengode yang sama di semua komputer: bawaan tiap sistem menggeser suaranya beberapa puluh milidetik.
    (await import('@mediabunny/aac-encoder')).registerAacEncoder();
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() }), track = new AudioBufferSource(AAC);
    output.addAudioTrack(track);
    await output.start();
    let start = 0;
    for (const [i, p] of this.projects.entries()) {
      this.message = this.projects.length > 1 ? `Mixing audio for scene ${i + 1} of ${this.projects.length}…` : 'Mixing audio…';
      this.emit();
      const n = Math.min(p.duration, this.last) - this.first, frames = this.sound.slice(start, start + n);
      // Sebagian scene: bingkai sebelumnya tidak dirender, jadi keadaannya dianggap sama dengan bingkai pertama.
      const lead = Array.from({ length: this.first }, () => ({ ...frames[0], cues: [] }));
      const mix = await renderSceneAudio(p, [...lead, ...frames], (this.absStartFrame + start) / FPS);
      await track.add(cutAudio(mix, this.first / FPS, n / FPS));
      start += n;
    }
    await output.finalize();
    return output.target.buffer!;
  }

  private fail(msg: string) {
    this.drop();
    this.state = 'error';
    this.message = msg;
    this.emit();
  }

  private async finish() {
    try {
      await this.encoder?.flush();
      this.encoder?.close();
      await this.uploadChain;
      if (this.uploadError) throw new Error(this.uploadError);
      await this.send('file', { name: 'audio.m4a' }, await this.voice());
      if (this.state !== 'audio') return;
      const srt = buildSrt(this.projects);
      if (srt.trim() && !this.opts.range) await this.send('file', { name: 'subtitles.srt' }, srt);
      this.state = 'encoding';
      this.message = 'Building the MP4…';
      this.emit();
      await this.send('finish', { fps: String(FPS) }, '');
      for (;;) {
        await new Promise((r) => setTimeout(r, 400));
        const st = (await (await fetch(`/__rigmo_render/status?job=${this.opts.job}`)).json()) as { state: string };
        if (st.state === 'done') {
          this.state = 'done';
          this.message = `Saved: ${this.out}`;
          this.emit();
          return;
        }
        if (st.state.startsWith('error')) throw new Error(st.state.slice(7));
      }
    } catch (e) {
      this.fail(e instanceof Error ? e.message : String(e));
    }
  }
}

const base64 = (data: AllowSharedBufferSource) => {
  const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
  return btoa(String.fromCharCode(...bytes));
};

/** Subtitle di pita hitam bawah bila cukup lega, atau di atas gambar. `bottom` = tepi bawah gambar. */
export function drawSubtitle(g: CanvasRenderingContext2D, text: string, width: number, height: number, bottom: number) {
  const size = Math.round(height * 0.034), bar = height - bottom;
  g.font = `500 ${size}px ${FILM_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = wrapText(g, text, width * 0.8), y = bar > size * 1.8 ? bottom + bar / 2 : height - size * 1.6;
  g.lineWidth = Math.max(3, size * 0.14);
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.fillStyle = '#F4EFE6';
  lines.forEach((line, i) => {
    const at = y + (i - (lines.length - 1) / 2) * size * 1.25;
    g.strokeText(line, width / 2, at);
    g.fillText(line, width / 2, at);
  });
}

function wrapText(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

/** Campur suara satu scene dengan pemutar yang sama dengan Studio. */
export async function renderSceneAudio(p: RigmoProject, frames: SoundFrame[], globalStartSec: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil((p.duration / FPS) * SAMPLE_RATE), SAMPLE_RATE);
  const sound = new FilmSound(ctx);
  await sound.load(p);
  frames.forEach((f, i) => sound.tick(p, i / FPS, globalStartSec + i / FPS, f));
  return ctx.startRendering();
}

/** Potongan tepat sepanjang `sec` detik mulai dari `from`. */
function cutAudio(mix: AudioBuffer, from: number, sec: number): AudioBuffer {
  const at = Math.round(from * mix.sampleRate), length = Math.round(sec * mix.sampleRate), out = new AudioBuffer({ numberOfChannels: mix.numberOfChannels, length, sampleRate: mix.sampleRate });
  for (let c = 0; c < mix.numberOfChannels; c++) out.copyToChannel(mix.getChannelData(c).subarray(at, at + length), c);
  return out;
}

export function encodeWav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels;
  const n = buf.length;
  const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const wstr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i));
  };
  wstr(0, 'RIFF');
  data.setUint32(4, 36 + n * ch * 2, true);
  wstr(8, 'WAVE');
  wstr(12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, ch, true);
  data.setUint32(24, buf.sampleRate, true);
  data.setUint32(28, buf.sampleRate * ch * 2, true);
  data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true);
  wstr(36, 'data');
  data.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i]));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([data.buffer], { type: 'audio/wav' });
}

function srtTime(sec: number) {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const p = (v: number, n = 2) => String(v).padStart(n, '0');
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

function buildSrt(projects: RigmoProject[]): string {
  const out: string[] = [];
  let base = 0;
  let n = 1;
  for (const p of projects) {
    const lines = p.aiStage.keys.filter((k): k is Line => k.kind === 'line' && k.caption !== false).sort((a, b) => a.frame - b.frame);
    for (const l of lines) {
      const a = base + l.frame / FPS;
      const b = a + lineFrames(l.text, l.voice?.duration ?? l.dur) / FPS;
      out.push(String(n++), `${srtTime(a)} --> ${srtTime(b)}`, l.text, '');
    }
    base += p.duration / FPS;
  }
  return out.join('\n');
}
