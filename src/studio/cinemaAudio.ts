/**
 * cinemaAudio.ts — Mesin Soundtrack & Foley Sinematik Prosedural (WebAudio Live + Parameter Identik untuk Export WAV 48kHz).
 *
 * Fitur:
 *  • 8 Mood Musik Orisinal Wild West (`frontier`, `ranch`, `chase`, `mystery`, `saloon`, `mine`, `climax`, `epilogue`)
 *    yang otomatis berganti sesuai scene yang sedang diputar.
 *  • Foley Sinkron Fisika: derap kuku kuda 4-ketuk/canter/gallop otomatis dari kecepatan kuda nyata!
 *  • Efek Suara Sinematik (`bell`, `whistle`, `trainWhistle`, `horseWhinny`, `impact`, `doorSlam`, `thunder`, `chime`, `click`, `tap`).
 */
import type { Sound } from './cast';

export type PreviewClip = {
  key: string; startSec: number; duration: number; gain: number;
} & ({ url: string } | { buffer: () => AudioBuffer });

export type CinemaAudioMood =
  | 'frontier'
  | 'ranch'
  | 'chase'
  | 'mystery'
  | 'saloon'
  | 'mine'
  | 'climax'
  | 'epilogue';

const MOOD_SCALES: Record<CinemaAudioMood, { bpm: number; rootHz: number; notes: number[]; pulse: boolean; dark: boolean }> = {
  frontier: { bpm: 84, rootHz: 146.83, notes: [0, 3, 5, 7, 10, 12, 10, 7], pulse: false, dark: false }, // D minor pentatonic
  ranch: { bpm: 96, rootHz: 196.0, notes: [0, 4, 7, 9, 12, 9, 7, 4], pulse: false, dark: false }, // G major warm
  chase: { bpm: 144, rootHz: 146.83, notes: [0, 0, 7, 10, 12, 10, 7, 5], pulse: true, dark: true }, // Driving Western gallop
  mystery: { bpm: 72, rootHz: 130.81, notes: [0, 1, 5, 7, 8, 7, 5, 1], pulse: false, dark: true }, // C Phrygian tension
  saloon: { bpm: 112, rootHz: 220.0, notes: [0, 4, 7, 11, 12, 9, 7, 4], pulse: false, dark: false }, // Ragtime saloon vibe
  mine: { bpm: 66, rootHz: 110.0, notes: [0, 3, 6, 7, 10, 7, 6, 3], pulse: false, dark: true }, // A blues/diminished suspense
  climax: { bpm: 152, rootHz: 164.81, notes: [0, 3, 7, 10, 12, 15, 12, 7], pulse: true, dark: true }, // E minor high stakes
  epilogue: { bpm: 78, rootHz: 174.61, notes: [0, 4, 7, 12, 14, 12, 9, 7], pulse: false, dark: false }, // F major sunset resolve
};

function semiToHz(rootHz: number, semis: number): number {
  return rootHz * Math.pow(2, semis / 12);
}

export class CinemaAudioEngine {
  private ctx: BaseAudioContext | null = null;
  /** Bila diisi (render offline), semua penjadwalan memakai waktu ini alih-alih `ctx.currentTime`. */
  timeBase: number | null = null;
  private offline = false;

  private now(): number {
    return this.timeBase ?? this.ctx?.currentTime ?? 0;
  }

  /** Pasang mesin ke `OfflineAudioContext` untuk render audio film (tanpa speaker). */
  attachOffline(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.offline = true;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.24;
    this.masterGain.connect(ctx.destination);
    this.voiceOut = ctx.createGain();
    this.voiceOut.connect(ctx.destination);
  }
  private masterGain: GainNode | null = null;
  private lastBeatIndex = -1;
  private lastHoofTime = 0;

  private ensureCtx(): BaseAudioContext | null {
    if (this.offline) return this.ctx;
    if (typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.ctx) {
        this.ctx = new Ctx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.24;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended' && this.ctx instanceof AudioContext) {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playPluck(freq: number, dur: number, vol: number, type: OscillatorType = 'triangle', detune = 0) {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;
    const t0 = this.now();
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.2, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.15), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(filter).connect(gain).connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private playNoiseBurst(dur: number, vol: number, bandHz: number, q = 1.6) {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;
    const len = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = bandHz;
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filt).connect(g).connect(out);
    src.start(this.now());
  }

  /* ═══════════ TRACK SUARA DIALOG (klip WAV, sinkron timeline) ═══════════ */
  private voiceBuffers = new Map<string, AudioBuffer | 'loading' | 'error'>();
  private activeVoices = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; ctxStart: number; offset: number }>();
  private voiceOut: GainNode | null = null;

  /** Muat (cache) buffer audio suara; aman dipanggil berulang. */
  preloadVoices(urls: string[]) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    for (const url of urls) {
      if (this.voiceBuffers.has(url)) continue;
      this.voiceBuffers.set(url, 'loading');
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.arrayBuffer();
        })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => this.voiceBuffers.set(url, buf))
        .catch(() => this.voiceBuffers.set(url, 'error'));
    }
  }

  private stopVoice(key: string) {
    const v = this.activeVoices.get(key);
    if (!v) return;
    try {
      v.src.stop();
    } catch {
      // sudah berhenti
    }
    v.src.disconnect();
    v.gain.disconnect();
    this.activeVoices.delete(key);
  }

  stopAllVoices() {
    for (const key of [...this.activeVoices.keys()]) this.stopVoice(key);
  }

  /**
   * Sinkronkan klip suara terhadap waktu scene `timeSec`. Klip dimulai pada offset yang benar (seek di tengah kalimat),
   * dihentikan saat pause / di luar rentang, dan di-restart bila drift terhadap timeline > 120 ms.
   */
  syncVoices(
    playing: boolean,
    muted: boolean,
    timeSec: number,
    clips: PreviewClip[]
  ) {
    if (!playing || muted) {
      this.stopAllVoices();
      this.setMusicDuck(false);
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    if (!this.voiceOut) {
      this.voiceOut = ctx.createGain();
      this.voiceOut.gain.value = 1;
      this.voiceOut.connect(ctx.destination);
    }
    const wanted = new Set<string>();
    for (const c of clips) {
      const local = timeSec - c.startSec;
      if (local < 0 || local >= c.duration - 0.02) continue;
      wanted.add(c.key);
      const act = this.activeVoices.get(c.key);
      if (act) {
        const pos = ctx.currentTime - act.ctxStart + act.offset;
        if (Math.abs(pos - local) <= 0.12) continue;
        this.stopVoice(c.key);
      }
      const buf = 'buffer' in c ? c.buffer() : this.voiceBuffers.get(c.url);
      if (!buf) {
        if ('url' in c) this.preloadVoices([c.url]);
        continue;
      }
      if (buf === 'loading' || buf === 'error') continue;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = c.gain;
      src.connect(g).connect(this.voiceOut);
      const offset = Math.min(Math.max(0, local), Math.max(0, buf.duration - 0.01));
      src.start(ctx.currentTime, offset);
      this.activeVoices.set(c.key, { src, gain: g, ctxStart: ctx.currentTime, offset });
    }
    for (const key of [...this.activeVoices.keys()]) if (!wanted.has(key)) this.stopVoice(key);
    this.setMusicDuck(wanted.size > 0);
  }

  /** Render offline: jadwalkan satu klip suara dialog pada waktu absolut `atSec`. */
  scheduleVoiceOffline(buf: AudioBuffer, atSec: number, gain: number) {
    if (!this.ctx || !this.voiceOut) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.voiceOut);
    src.start(Math.max(0, atSec));
  }

  /** Render offline: set duck musik pada waktu `timeBase` saat ini. */
  setMusicDuckAt(on: boolean) {
    this.setMusicDuck(on);
  }

  private ducked = false;
  private setMusicDuck(on: boolean) {
    if (on === this.ducked || !this.ctx || !this.masterGain) return;
    this.ducked = on;
    const t = this.now();
    this.masterGain.gain.cancelScheduledValues(t);
    this.masterGain.gain.setTargetAtTime(on ? 0.1 : 0.24, t, on ? 0.08 : 0.35);
  }

  /** Dipanggil per frame saat film diputar di Rigmo Max untuk menggerakkan skor musik & Foley derap kuku kuda! */
  tickPlayback(playing: boolean, muted: boolean, timeSec: number, mood: CinemaAudioMood, maxHorseSpeed: number) {
    if (!playing || muted) {
      this.lastBeatIndex = -1;
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx || (!this.offline && ctx.state !== 'running')) return;

    const cfg = MOOD_SCALES[mood] ?? MOOD_SCALES.frontier;
    const beatDur = 60 / cfg.bpm;
    const beatIdx = Math.floor(timeSec / (beatDur * 0.5)); // eighth-note grid
    if (beatIdx !== this.lastBeatIndex) {
      this.lastBeatIndex = beatIdx;
      const step = ((beatIdx % cfg.notes.length) + cfg.notes.length) % cfg.notes.length;
      const barPos = beatIdx % 8;

      // Bass root setiap awal bar & ketukan tengah
      if (barPos === 0 || barPos === 4) {
        const bassSemi = barPos === 0 ? 0 : cfg.dark ? -2 : -5;
        this.playPluck(semiToHz(cfg.rootHz * 0.5, bassSemi), beatDur * 1.4, 0.24, 'sine');
      }
      // Petikan gitar/banjo arpeggio sinematik
      if (barPos % 2 === 0 || cfg.pulse) {
        const noteHz = semiToHz(cfg.rootHz * 2, cfg.notes[step]);
        this.playPluck(noteHz, beatDur * (cfg.pulse ? 0.45 : 0.95), cfg.pulse ? 0.10 : 0.085, 'triangle');
      }
      // Melodi suling/harmonika lembut tiap 4 bar
      if (beatIdx % 16 === 2 || beatIdx % 16 === 10) {
        const leadHz = semiToHz(cfg.rootHz * 4, cfg.notes[(step + 2) % cfg.notes.length]);
        this.playPluck(leadHz, beatDur * 1.6, 0.055, 'sine', 6);
      }
      // Perkusi chase snare/tom pada adegan kejar-kejaran & klimaks
      if (cfg.pulse) {
        if (barPos === 0 || barPos === 3 || barPos === 6) {
          this.playPluck(78, 0.14, 0.22, 'sine');
        }
        if (barPos === 2 || barPos === 6) {
          this.playNoiseBurst(0.08, 0.09, 1400, 1.4);
        }
      }
    }

    // Foley Derap Kuku Kuda otomatis sinkron dengan kecepatan kuda tercepat di panggung!
    if (maxHorseSpeed >= 1.2) {
      const interval = maxHorseSpeed >= 9.0 ? 0.13 : maxHorseSpeed >= 5.2 ? 0.18 : maxHorseSpeed >= 2.8 ? 0.25 : 0.36;
      if (timeSec - this.lastHoofTime >= interval || timeSec < this.lastHoofTime) {
        this.lastHoofTime = timeSec;
        const vol = Math.min(0.22, 0.07 + maxHorseSpeed * 0.013);
        this.playNoiseBurst(0.055, vol, 360 + Math.random() * 140, 2.2);
        this.playPluck(95 + Math.random() * 25, 0.05, vol * 0.65, 'triangle');
      }
    }
  }

  /** Mainkan efek suara event film (`Cue` di timeline) secara ekspresif! */
  triggerCue(sound: Sound, gainMul = 1.0, muted = false) {
    if (muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const v = Math.max(0.05, Math.min(1.0, gainMul));

    switch (sound) {
      case 'trainWhistle': {
        // Peluit lokomotif uap klasik (chord minor-third hangat bergetar)
        this.playPluck(415.3, 1.35, 0.16 * v, 'triangle');
        this.playPluck(523.25, 1.35, 0.13 * v, 'triangle', 4);
        this.playPluck(622.25, 1.25, 0.10 * v, 'sine', -5);
        this.playNoiseBurst(0.95, 0.06 * v, 2100, 3.0);
        break;
      }
      case 'horseWhinny': {
        const t0 = this.now();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, t0);
        osc.frequency.exponentialRampToValueAtTime(920, t0 + 0.16);
        osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.58);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 1100;
        filt.Q.value = 2.8;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.14 * v, t0 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.62);
        osc.connect(filt).connect(g).connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.64);
        break;
      }
      case 'impact': {
        this.playPluck(68, 0.28, 0.36 * v, 'sine');
        this.playNoiseBurst(0.22, 0.26 * v, 420, 1.1);
        break;
      }
      case 'doorSlam': {
        this.playPluck(92, 0.18, 0.28 * v, 'triangle');
        this.playNoiseBurst(0.14, 0.22 * v, 680, 1.4);
        break;
      }
      case 'thunder': {
        this.playPluck(54, 1.4, 0.32 * v, 'sawtooth');
        this.playNoiseBurst(1.25, 0.24 * v, 220, 0.8);
        break;
      }
      case 'chime':
      case 'bell': {
        this.playPluck(587.33, 1.6, 0.22 * v, 'sine');
        this.playPluck(1174.66, 1.1, 0.10 * v, 'sine', 5);
        this.playPluck(1760.0, 0.7, 0.05 * v, 'sine');
        break;
      }
      case 'whistle': {
        const t0 = this.now();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180, t0);
        osc.frequency.exponentialRampToValueAtTime(1620, t0 + 0.18);
        osc.frequency.exponentialRampToValueAtTime(1320, t0 + 0.34);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.12 * v, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
        osc.connect(g).connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.38);
        break;
      }
      case 'gunshot': {
        // Letusan tajam (crack) + dentum rendah + gema lembah panjang
        this.playNoiseBurst(0.09, 0.55 * v, 2600, 0.5);
        this.playNoiseBurst(0.16, 0.42 * v, 900, 0.7);
        this.playPluck(58, 0.32, 0.42 * v, 'sine');
        const ctx2 = this.ctx!;
        const t0 = this.now();
        const len = Math.floor(ctx2.sampleRate * 1.6);
        const buf = ctx2.createBuffer(1, len, ctx2.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        const src = ctx2.createBufferSource();
        src.buffer = buf;
        const lp = ctx2.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 700;
        const g = ctx2.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.12 * v, t0 + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
        src.connect(lp).connect(g).connect(this.masterGain!);
        src.start(t0 + 0.05);
        break;
      }
      case 'punch': {
        this.playPluck(84, 0.16, 0.34 * v, 'sine');
        this.playNoiseBurst(0.07, 0.28 * v, 520, 1.0);
        break;
      }
      case 'click':
        this.playNoiseBurst(0.035, 0.14 * v, 1800, 3.0);
        break;
      case 'tap':
      default:
        this.playPluck(220, 0.1, 0.14 * v, 'triangle');
        break;
    }
  }
}
