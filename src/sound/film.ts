/**
 * Pemutar suara film, satu untuk Studio dan ekspor: yang terdengar saat diputar sama dengan yang masuk ke video.
 * Dialog, musik, suasana, efek di timeline, derap kuda, dan musik penanda dicampur di sini, menurut posisi kamera film.
 */
import { mediaUrl } from '../studio/media';
import { cameraWindBuffer } from '../studio/cameraWind';
import type { AudioTrack, RigmoProject } from '../studio/rigmoFormat';
import type { Line } from '../studio/scene';
import { HOOVES, layersOf, recordingUrl, type Sound } from './library';
import { beatAt, playBeat, synthCue } from './synth';

type Spot = { x: number; y: number; z: number };
/** Keadaan satu bingkai film. */
export interface SoundFrame {
  cues: Array<{ sound: Sound; gain: number; from?: string }>;
  /** Pendengar: mata kamera film dan arah pandangnya di bidang datar. */
  cam?: Spot & { fx: number; fz: number };
  horses?: Record<string, Spot & { v: number }>;
  actors?: Record<string, Spot>;
}

type Bus = 'voice' | 'music' | 'ambience' | 'direct';
interface Clip {
  key: string;
  bus: Bus;
  url?: string;
  buffer?: () => AudioBuffer;
  /** Detik scene. */
  from: number;
  to: number;
  gain: number;
  fadeIn: number;
  fadeOut: number;
  offset: number;
  loop?: boolean;
  /** Pembicara: letak suaranya mengikuti dia. */
  who?: string;
  /** Mix jadi: selama diputar, efek, derap, dan musik lain diam. */
  full?: boolean;
}
interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
  /** Jam konteks saat mulai, dan posisi di dalam rekaman saat itu. */
  since: number;
  offset: number;
}


/** Rekaman yang sudah dimuat, dipakai bersama pratinjau dan ekspor. `null` = gagal. */
const ready = new Map<string, AudioBuffer | null>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
function load(url: string): Promise<AudioBuffer | null> {
  let job = loading.get(url);
  if (!job) {
    // Konteks offline boleh dipakai sebelum ada klik. Konteks biasa tidak.
    job = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((raw) => new OfflineAudioContext(2, 1, 48000).decodeAudioData(raw))
      .catch(() => null);
    loading.set(url, job);
    void job.then((b) => ready.set(url, b));
  }
  return job;
}

/** Isi rekaman yang dirujuk scene, untuk ditampilkan atau diukur. null = filenya tidak ada. */
export const readSound = (url: string) => load(mediaUrl(url));

function clipsOf(p: RigmoProject): Clip[] {
  const track = (t: AudioTrack, bus: Bus, i: number): Clip => ({
    key: `${bus}${i}`, bus: t.direct ? 'direct' : bus, url: mediaUrl(t.url), from: t.f0 / p.fps, to: t.f1 / p.fps,
    gain: t.gain, fadeIn: t.fadeIn, fadeOut: t.fadeOut, offset: t.offset ?? 0, loop: bus === 'ambience', full: t.direct,
  });
  return [
    ...p.aiStage.keys.filter((k): k is Line => k.kind === 'line' && !!k.voice).map((k): Clip => ({
      key: k.id, bus: 'voice', url: mediaUrl(k.voice!.src), from: k.frame / p.fps, to: k.frame / p.fps + k.voice!.duration,
      gain: (k.voice!.gain ?? 1) * 1.15, fadeIn: 0, fadeOut: 0, offset: 0, who: k.actor,
    })),
    ...(p.aiStage.music ?? []).map((t, i) => track(t, 'music', i)),
    ...(p.aiStage.ambience ?? []).map((t, i) => track(t, 'ambience', i)),
    ...(p.cameraWind
      ? [{ key: 'angin', bus: 'direct' as const, buffer: () => cameraWindBuffer(p), from: 0, to: p.duration / p.fps, gain: p.cameraWind, fadeIn: 0, fadeOut: 0, offset: 0 }]
      : []),
  ];
}

/** Kuat menurut jarak ke kamera, dan arah kiri kanannya. */
function place(cam: SoundFrame['cam'], at: Spot | undefined, near: number, least: number) {
  if (!cam || !at) return { level: 1, pan: 0 };
  const dx = at.x - cam.x, dz = at.z - cam.z, d = Math.max(0.01, Math.hypot(dx, at.y - cam.y, dz));
  const pan = ((dz * cam.fx - dx * cam.fz) / d) * 0.9;
  return { level: Math.max(least, Math.min(1, near / d)), pan: Math.max(-0.85, Math.min(0.85, pan)) };
}

export class FilmSound {
  private ctx: BaseAudioContext | null = null;
  private bus!: Record<Bus | 'fx' | 'synth' | 'mood', AudioNode> & { music: GainNode };
  private clips: Clip[] = [];
  private from: unknown[] = [];
  private playing = new Map<string, Voice>();
  private hooves = new Map<string, Voice>();
  private beat = -1;
  private idle = true;

  /** Dengan konteks offline = ekspor: waktu dihitung dari bingkai, bukan jam speaker. */
  constructor(private offline?: OfflineAudioContext) {
    if (offline) this.open(offline);
  }

  private open(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const node = (gain: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(to);
      return g;
    };
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 3;
    press.connect(ctx.destination);
    const out = node(0.9, press), music = node(1, out);
    this.bus = { voice: out, ambience: out, fx: out, music, synth: node(0.6, out), mood: node(0.26, music), direct: ctx.destination };
  }

  /** Muat semua rekaman scene ini. Hasil: yang gagal. */
  async load(p: RigmoProject): Promise<string[]> {
    const urls = new Set(clipsOf(p).flatMap((c) => c.url ?? []));
    for (const k of p.aiStage.keys) if (k.kind === 'sound') for (const l of layersOf(k.sound)) urls.add(recordingUrl(l.rec));
    if (p.aiStage.horses?.length) for (const h of HOOVES) urls.add(recordingUrl(h.rec));
    const all = [...urls], got = await Promise.all(all.map(load));
    return all.filter((_, i) => !got[i]);
  }

  /** Mainkan bingkai pada detik scene `t`. `filmSec` = detik di film utuh, supaya ketukan menyambung antar scene. */
  tick(p: RigmoProject, t: number, filmSec: number, f: SoundFrame) {
    if (!this.ctx) this.open(new AudioContext());
    const ctx = this.ctx!;
    if (!this.offline && ctx.state !== 'running') {
      void (ctx as AudioContext).resume();
      return;
    }
    const now = this.offline ? t : ctx.currentTime;
    this.idle = false;
    const from = [p.id, p.aiStage.keys, p.aiStage.music, p.aiStage.ambience, p.cameraWind];
    if (from.some((v, i) => v !== this.from[i])) {
      this.stop();
      this.idle = false;
      this.from = from;
      this.clips = clipsOf(p);
      void this.load(p);
    }
    const on = this.clips.filter((c) => t >= c.from && t < c.to), full = on.some((c) => c.full);
    const talk = this.clips.some((c) => c.bus === 'voice' && t >= c.from - 0.15 && t < c.to + 0.2);
    this.bus.music.gain.setTargetAtTime(talk ? 0.38 : 1, now, 0.12);
    this.syncClips(on, t, now, f);
    this.syncHooves(full ? undefined : f.horses, f.cam, now);
    if (!full) for (const c of f.cues) this.cue(c, f, now);
    // Musik penanda hanya untuk scene yang memilihnya dan belum punya musik.
    const mood = !full && !p.aiStage.music?.length ? p.audioMood : undefined;
    const beat = mood ? beatAt(mood, filmSec) : -1;
    if (mood && beat !== this.beat) playBeat(mood, beat, { ctx, to: this.bus.mood, at: now });
    this.beat = beat;
  }

  /** Satu efek di luar film, misalnya peluit kereta di Playtest. */
  once(sound: Sound, gain: number) {
    if (!this.ctx) this.open(new AudioContext());
    void (this.ctx as AudioContext).resume();
    this.cue({ sound, gain }, { cues: [] }, this.ctx!.currentTime);
  }

  /** Diam: jeda, dibisukan, atau pindah scene. */
  stop() {
    if (this.idle) return;
    this.idle = true;
    for (const map of [this.playing, this.hooves]) {
      for (const v of map.values()) this.end(v, this.ctx!.currentTime);
      map.clear();
    }
    this.beat = -1;
  }

  private start(buffer: AudioBuffer, to: AudioNode, now: number, offset: number, loop: boolean, gain: number, pan: number): Voice {
    const ctx = this.ctx!, src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buffer;
    src.loop = loop;
    g.gain.value = gain;
    p.pan.value = pan;
    // Tanpa arah, stereo aslinya dilewatkan utuh.
    if (pan) src.connect(g).connect(p).connect(to);
    else src.connect(g).connect(to);
    src.start(now, offset);
    return { src, gain: g, pan: p, since: now, offset };
  }

  /** Redup singkat supaya tidak ada bunyi klik. */
  private end(v: Voice, now: number) {
    v.gain.gain.setTargetAtTime(0, now, 0.008);
    v.src.stop(now + 0.05);
  }

  private syncClips(on: Clip[], t: number, now: number, f: SoundFrame) {
    for (const [key, v] of this.playing) {
      if (on.some((c) => c.key === key)) continue;
      this.end(v, now);
      this.playing.delete(key);
    }
    for (const c of on) {
      const local = t - c.from, level = c.gain * Math.min(1, c.fadeIn ? local / c.fadeIn : 1, c.fadeOut ? (c.to - t) / c.fadeOut : 1);
      const v = this.playing.get(c.key);
      if (v && (this.offline || Math.abs(now - v.since + v.offset - (local + c.offset)) < 0.12)) {
        if (c.fadeIn || c.fadeOut) v.gain.gain.setTargetAtTime(level, now, 0.02);
        continue;
      }
      if (v) {
        this.end(v, now);
        this.playing.delete(c.key);
      }
      const buffer = c.buffer?.() ?? ready.get(c.url!);
      const at = local + c.offset;
      if (!buffer || (!c.loop && at >= buffer.duration)) continue;
      const s = c.who ? place(f.cam, f.actors?.[c.who], 5, 0.5) : { level: 1, pan: 0 };
      const voice = this.start(buffer, this.bus[c.bus], now, c.loop ? at % buffer.duration : at, !!c.loop, level * s.level, s.pan * 0.6);
      voice.offset = at;
      this.playing.set(c.key, voice);
    }
  }

  private syncHooves(horses: SoundFrame['horses'], cam: SoundFrame['cam'], now: number) {
    for (const [key, v] of this.hooves) if (!horses?.[key.slice(0, key.lastIndexOf('/'))]) v.gain.gain.setTargetAtTime(0, now, 0.05);
    for (const [id, h] of Object.entries(horses ?? {})) {
      const s = place(cam, h, 6, 0);
      HOOVES.forEach((hoof, i) => {
        const key = `${id}/${i}`, w = hoof.at(h.v) * hoof.gain * s.level;
        let v = this.hooves.get(key);
        if (!v) {
          const buffer = ready.get(recordingUrl(hoof.rec));
          if (!w || !buffer) return;
          // Tiap kuda mulai di tempat berbeda supaya derapnya tidak seragam.
          let seed = i * 7;
          for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
          v = this.start(buffer, this.bus.fx, now, (seed / 9973) * buffer.duration, true, 0, s.pan || 1e-3);
          this.hooves.set(key, v);
        }
        v.gain.gain.setTargetAtTime(w, now, 0.06);
        v.pan.pan.setTargetAtTime(s.pan, now, 0.06);
        if (w) v.src.playbackRate.setTargetAtTime(Math.max(0.6, hoof.rate(h.v)), now, 0.1);
      });
    }
  }

  private cue(c: SoundFrame['cues'][number], f: SoundFrame, now: number) {
    const s = place(f.cam, c.from ? f.actors?.[c.from] ?? f.horses?.[c.from] : undefined, 8, 0.25);
    const layers = layersOf(c.sound), buffers = layers.map((l) => ready.get(recordingUrl(l.rec)));
    if (layers.length && buffers.every(Boolean)) {
      layers.forEach((l, i) => {
        const v = this.start(buffers[i]!, this.bus.fx, now + (l.delay ?? 0), 0, false, l.gain * c.gain * s.level, s.pan);
        if (l.rate) v.src.playbackRate.value = l.rate;
      });
      return;
    }
    const ctx = this.ctx!, g = ctx.createGain(), pan = ctx.createStereoPanner();
    g.gain.value = c.gain * s.level;
    pan.pan.value = s.pan;
    g.connect(pan).connect(this.bus.synth);
    synthCue(c.sound, { ctx, to: g, at: now });
  }
}
