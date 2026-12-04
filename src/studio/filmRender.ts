/**
 * filmRender.ts — Render film frame-baked (deterministik) dari Rigmo Max ke MP4.
 *
 * Alur:
 *   1. Setiap loop engine, playhead dipaku ke frame berikutnya (tanpa jam realtime). Simulasi panggung memakai
 *      fidelitas penuh, jadi frame yang dirender identik dengan saat film diputar berurutan.
 *   2. Setelah frame digambar, canvas disalin ke kanvas 2D output (letterbox + subtitle burn-in) → JPEG → dev server.
 *      Loop berikutnya menahan frame yang sama sampai upload selesai, baru maju satu frame.
 *   3. Data audio per frame (mood, kecepatan kuda, cue SFX) direkam. Setelah semua frame selesai, audio tiap scene
 *      dirender offline (musik prosedural + foley + SFX + klip suara dialog) lalu dikirim sebagai WAV.
 *   4. Dev server menyusun JPEG + WAV menjadi `renders/<job>/<job>.mp4` dengan ffmpeg (+ `subtitles.srt`).
 */
import { ASPECTS } from '../sim/engine';
import { CinemaAudioEngine, type CinemaAudioMood } from './cinemaAudio';
import type { Sound } from './cast';
import type { RigmoProject } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import { FPS, lineFrames, type Line } from './scene';

export interface FilmRenderOptions {
  /** Nama job (folder output `renders/<job>/`). Huruf, angka, `_`, `-`. */
  job: string;
  /** Ukuran video output. Default 1920×1080. */
  width?: number;
  height?: number;
  /** `all` = seluruh scene di file, `current` = hanya scene aktif. */
  scope?: 'all' | 'current';
  /** Rentang scene (indeks, inklusif) bila scope `all`. */
  fromScene?: number;
  toScene?: number;
  /** Burn-in subtitle ke video. Default true. */
  burnSubtitles?: boolean;
}

export type FilmRenderState = 'rendering' | 'audio' | 'encoding' | 'done' | 'error' | 'cancelled';

interface FrameAudio {
  mood: CinemaAudioMood;
  horseSpeed: number;
  cues: Array<{ sound: Sound; gain: number }>;
}

const SAMPLE_RATE = 48000;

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
  frame = 0;
  globalIndex = 0;
  private waiting = false;
  private encoder: VideoEncoder | null = null;
  private uploadChain: Promise<void> = Promise.resolve();
  private uploadError: string | null = null;
  private audio: FrameAudio[] = [];
  private outCanvas: HTMLCanvasElement;
  private out2d: CanvasRenderingContext2D;
  private startedAt = performance.now();
  private listeners = new Set<() => void>();

  constructor(
    private session: RigmoSession,
    readonly opts: FilmRenderOptions
  ) {
    const all = session.file.projects;
    if (opts.scope === 'current') {
      this.projects = [session.project];
    } else {
      const a = Math.max(0, opts.fromScene ?? 0);
      const b = Math.min(all.length - 1, opts.toScene ?? all.length - 1);
      this.projects = all.slice(a, b + 1);
    }
    this.total = this.projects.reduce((acc, p) => acc + p.duration, 0);
    for (const p of all) {
      if (p.id === this.projects[0]?.id) break;
      this.absStartFrame += p.duration;
    }
    this.width = opts.width ?? 1920;
    this.height = opts.height ?? 1080;
    this.outCanvas = document.createElement('canvas');
    this.outCanvas.width = this.width;
    this.outCanvas.height = this.height;
    this.out2d = this.outCanvas.getContext('2d')!;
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

  get progress() {
    return this.total ? this.globalIndex / this.total : 1;
  }

  get etaSec() {
    const el = (performance.now() - this.startedAt) / 1000;
    const p = this.progress;
    return p > 0.002 ? (el / p) * (1 - p) : 0;
  }

  async start() {
    if (typeof VideoEncoder === 'undefined') throw new Error('Browser tidak mendukung WebCodecs VideoEncoder.');
    const base = { width: this.width, height: this.height, bitrate: 18_000_000, framerate: FPS, avc: { format: 'annexb' as const } };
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
    if (!config) throw new Error('Encoder H.264 tidak tersedia di browser ini.');
    const r = await fetch(`/__rigmo_render/start?job=${this.opts.job}`, { method: 'POST' });
    if (!r.ok) throw new Error('Dev server menolak job render: ' + (await r.text()));
    this.encoder = new VideoEncoder({
      output: (chunk) => {
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        // Kirim berurutan (urutan stream H.264 wajib terjaga).
        this.uploadChain = this.uploadChain.then(async () => {
          if (this.uploadError) return;
          const res = await fetch(`/__rigmo_render/chunk?job=${this.opts.job}`, { method: 'POST', body: buf });
          if (!res.ok) this.uploadError = 'upload chunk gagal';
        });
      },
      error: (e) => this.fail('VideoEncoder: ' + e.message),
    });
    this.encoder.configure(config);
    this.message = `Encoder ${config.codec} (${config.hardwareAcceleration})`;
    this.startedAt = performance.now();
  }

  cancel() {
    if (this.state === 'rendering' || this.state === 'audio') {
      void fetch(`/__rigmo_render/cancel?job=${this.opts.job}`, { method: 'POST' }).catch(() => {});
      try {
        this.encoder?.close();
      } catch {
        // sudah ditutup
      }
      this.state = 'cancelled';
      this.message = 'Render dibatalkan.';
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

  /** Dipanggil setelah simulasi panggung maju ke frame ini: rekam data audio frame. */
  recordAudioFrame(horseSpeed: number) {
    if (this.waiting) return;
    const keys = this.project.aiStage.keys;
    const cues: FrameAudio['cues'] = [];
    for (const k of keys) if (k.kind === 'sound' && k.frame === this.frame) cues.push({ sound: k.sound, gain: k.gain });
    this.audio[this.globalIndex] = { mood: this.project.audioMood ?? 'frontier', horseSpeed, cues };
  }

  private activeSubtitle(): string {
    const keys = this.project.aiStage.keys;
    let best: Line | null = null;
    for (const k of keys) {
      if (k.kind !== 'line') continue;
      if (k.frame <= this.frame && this.frame < k.frame + lineFrames(k.text, k.voice?.duration)) {
        if (!best || k.frame > best.frame) best = k;
      }
    }
    return best?.text ?? '';
  }

  private compose(canvas: HTMLCanvasElement) {
    const g = this.out2d;
    const { w, h } = this.innerSize();
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.width, this.height);
    const top = Math.round((this.height - h) / 2);
    g.drawImage(canvas, 0, top, w, h);
    if (this.opts.burnSubtitles === false) return;
    const text = this.activeSubtitle();
    if (!text) return;
    const size = Math.round(this.height * 0.034);
    g.font = `500 ${size}px "Segoe UI", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const barH = this.height - (top + h);
    const y = barH > size * 1.8 ? top + h + barH / 2 : this.height - size * 1.6;
    const lines = wrapText(g, text, this.width * 0.8);
    lines.forEach((ln, i) => {
      const yy = y + (i - (lines.length - 1) / 2) * size * 1.25;
      g.lineWidth = Math.max(3, size * 0.14);
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.strokeText(ln, this.width / 2, yy);
      g.fillStyle = '#F4EFE6';
      g.fillText(ln, this.width / 2, yy);
    });
  }

  /** Dipanggil tepat setelah engine menggambar frame. */
  onAfterRender(canvas: HTMLCanvasElement) {
    if (this.state !== 'rendering' || this.waiting || !this.encoder) return;
    if (this.uploadError) {
      this.fail(this.uploadError);
      return;
    }
    // Backpressure: tunggu encoder bila antrean menumpuk (frame yang sama dirender ulang, tidak ditangkap).
    if (this.encoder.encodeQueueSize > 6) return;
    this.compose(canvas);
    const idx = this.globalIndex;
    const frame = new VideoFrame(this.outCanvas, { timestamp: Math.round((idx * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    this.encoder.encode(frame, { keyFrame: idx % (FPS * 2) === 0 });
    frame.close();
    this.advance();
  }

  private advance() {
    if (this.state !== 'rendering') return;
    this.globalIndex++;
    this.frame++;
    if (this.frame >= this.project.duration) {
      this.frame = 0;
      this.pIdx++;
    }
    this.waiting = false;
    if (this.pIdx >= this.projects.length) {
      this.state = 'audio';
      this.message = 'Menyelesaikan video & merender audio…';
      this.emit();
      void this.finish();
      return;
    }
    if (this.globalIndex % 12 === 0) this.emit();
  }

  private fail(msg: string) {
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
      let startFrame = 0;
      for (let i = 0; i < this.projects.length; i++) {
        if (this.state !== 'audio') return;
        const p = this.projects[i];
        this.message = `Merender audio scene ${i + 1}/${this.projects.length}…`;
        this.emit();
        const wav = await renderSceneAudio(p, this.audio.slice(startFrame, startFrame + p.duration), (this.absStartFrame + startFrame) / FPS);
        const r = await fetch(`/__rigmo_render/file?job=${this.opts.job}&name=audio_${String(i).padStart(3, '0')}.wav`, {
          method: 'POST',
          body: wav,
        });
        if (!r.ok) throw new Error('upload audio scene ' + i);
        startFrame += p.duration;
      }
      await fetch(`/__rigmo_render/file?job=${this.opts.job}&name=subtitles.srt`, {
        method: 'POST',
        body: buildSrt(this.projects),
      });
      this.state = 'encoding';
      this.message = 'ffmpeg menyusun video…';
      this.emit();
      await fetch(`/__rigmo_render/finish?job=${this.opts.job}&fps=${FPS}`, { method: 'POST' });
      for (;;) {
        await new Promise((r) => setTimeout(r, 1500));
        const st = (await (await fetch(`/__rigmo_render/status?job=${this.opts.job}`)).json()) as { state: string; out?: string; log?: string };
        if (st.state === 'done') {
          this.state = 'done';
          this.message = `Selesai: ${st.out}`;
          this.emit();
          return;
        }
        if (st.state.startsWith('error')) throw new Error('ffmpeg: ' + (st.log ?? '').slice(-400));
      }
    } catch (e) {
      this.fail(String(e));
    }
  }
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

/** Render audio satu scene secara offline: musik prosedural + foley derap + SFX + dialog. */
async function renderSceneAudio(p: RigmoProject, frames: FrameAudio[], globalStartSec: number): Promise<Blob> {
  const dur = p.duration / FPS;
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * SAMPLE_RATE), SAMPLE_RATE);
  const eng = new CinemaAudioEngine();
  eng.attachOffline(ctx);

  const voices = p.aiStage.keys.filter((k): k is Line => k.kind === 'line' && !!k.voice);
  const voiceWindows: Array<[number, number]> = [];
  for (const v of voices) {
    try {
      const ab = await (await fetch('/' + v.voice!.src.replace(/^\/+/, ''))).arrayBuffer();
      const buf = await ctx.decodeAudioData(ab);
      const at = v.frame / FPS;
      eng.scheduleVoiceOffline(buf, at, v.voice!.gain ?? 1);
      voiceWindows.push([at, at + buf.duration]);
    } catch {
      // klip hilang: lewati (tercatat sebagai senyap)
    }
  }

  for (let f = 0; f < p.duration; f++) {
    const fa = frames[f];
    const t = f / FPS;
    eng.timeBase = t;
    const speaking = voiceWindows.some(([a, b]) => t >= a && t < b);
    eng.setMusicDuckAt(speaking);
    // Grid musik memakai waktu global film agar ketukan menyambung antar-scene.
    eng.tickPlayback(true, false, globalStartSec + t, fa?.mood ?? p.audioMood ?? 'frontier', fa?.horseSpeed ?? 0);
    for (const c of fa?.cues ?? []) eng.triggerCue(c.sound, c.gain, false);
  }
  const rendered = await ctx.startRendering();
  return encodeWav(rendered);
}

function encodeWav(buf: AudioBuffer): Blob {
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
    const lines = p.aiStage.keys.filter((k): k is Line => k.kind === 'line').sort((a, b) => a.frame - b.frame);
    for (const l of lines) {
      const a = base + l.frame / FPS;
      const b = a + lineFrames(l.text, l.voice?.duration) / FPS;
      out.push(String(n++), `${srtTime(a)} --> ${srtTime(b)}`, l.text, '');
    }
    base += p.duration / FPS;
  }
  return out.join('\n');
}
