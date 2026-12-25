/** Bunyi yang dibuat langsung tanpa rekaman: efek sederhana dan musik penanda tempo. */
import { mulberry32 } from '../sim/mathx';
import { MOODS, type Mood, type MoodId, type Sound } from './library';

/** Tujuan dan waktu bunyi. */
export interface Out {
  ctx: BaseAudioContext;
  to: AudioNode;
  at: number;
}

/** Petikan: nada yang meredup. */
function pluck({ ctx, to, at }: Out, hz: number, dur: number, vol: number, type: OscillatorType = 'triangle', detune = 0) {
  const osc = ctx.createOscillator(), low = ctx.createBiquadFilter(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = hz;
  osc.detune.value = detune;
  low.type = 'lowpass';
  low.frequency.setValueAtTime(hz * 4.2, at);
  low.frequency.exponentialRampToValueAtTime(Math.max(180, hz * 1.15), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(low).connect(g).connect(to);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** Desis putih yang sama tiap kali, dipakai bersama semua letupan. */
const hiss = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise({ ctx, to, at }: Out, dur: number, vol: number, hz: number, q = 1.6, type: BiquadFilterType = 'bandpass', decay = dur * 0.35) {
  let buffer = hiss.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0), rnd = mulberry32(1887);
    for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1;
    hiss.set(ctx, buffer);
  }
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buffer;
  band.type = type;
  band.frequency.value = hz;
  band.Q.value = q;
  g.gain.setValueAtTime(vol, at);
  g.gain.setTargetAtTime(0, at, decay);
  src.connect(band).connect(g).connect(to);
  src.start(at);
  src.stop(at + dur);
}

/** Nada yang meluncur: [detik, Hz], lalu [detik, kuat]. */
function glide({ ctx, to, at }: Out, type: OscillatorType, pitch: Array<[number, number]>, level: Array<[number, number]>, band?: [number, number]) {
  const osc = ctx.createOscillator(), g = ctx.createGain(), end = level[level.length - 1][0];
  osc.type = type;
  pitch.forEach(([t, hz], i) => (i ? osc.frequency.exponentialRampToValueAtTime(hz, at + t) : osc.frequency.setValueAtTime(hz, at)));
  level.forEach(([t, v], i) => (i ? g.gain.exponentialRampToValueAtTime(v, at + t) : g.gain.setValueAtTime(v, at)));
  if (band) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    [f.frequency.value, f.Q.value] = band;
    osc.connect(f).connect(g);
  } else osc.connect(g);
  g.connect(to);
  osc.start(at);
  osc.stop(at + end + 0.02);
}

/** Yang punya rekaman boleh tidak ada di sini; test-sound.ts memastikan tiap efek berbunyi. */
const CUES: Partial<Record<Sound, (o: Out) => void>> = {
  trainWhistle(o) {
    pluck(o, 415.3, 1.35, 0.16);
    pluck(o, 523.25, 1.35, 0.13, 'triangle', 4);
    pluck(o, 622.25, 1.25, 0.1, 'sine', -5);
    noise(o, 0.95, 0.06, 2100, 3);
  },
  horseWhinny: (o) => glide(o, 'sawtooth', [[0, 520], [0.16, 920], [0.58, 340]], [[0, 0.001], [0.06, 0.14], [0.62, 0.001]], [1100, 2.8]),
  whistle: (o) => glide(o, 'sine', [[0, 1180], [0.18, 1620], [0.34, 1320]], [[0, 0.001], [0.03, 0.12], [0.36, 0.001]]),
  impact(o) {
    pluck(o, 68, 0.28, 0.36, 'sine');
    noise(o, 0.22, 0.26, 420, 1.1);
  },
  doorSlam(o) {
    pluck(o, 92, 0.18, 0.28);
    noise(o, 0.14, 0.22, 680, 1.4);
  },
  barnDoor: (o) => noise(o, 1.2, 0.12, 300, 1.2, 'bandpass', 0.8),
  thunder(o) {
    pluck(o, 54, 1.4, 0.32, 'sawtooth');
    noise(o, 1.25, 0.24, 220, 0.8);
  },
  bell(o) {
    pluck(o, 587.33, 1.6, 0.22, 'sine');
    pluck(o, 1174.66, 1.1, 0.1, 'sine', 5);
    pluck(o, 1760, 0.7, 0.05, 'sine');
  },
  chime: (o) => CUES.bell!(o),
  gunshot(o) {
    // Letusan tajam, dentum rendah, lalu gema lembah.
    noise(o, 0.09, 0.55, 2600, 0.5);
    noise(o, 0.16, 0.42, 900, 0.7);
    pluck(o, 58, 0.32, 0.42, 'sine');
    noise({ ...o, at: o.at + 0.05 }, 1.6, 0.12, 700, 0.7, 'lowpass');
  },
  rifle: (o) => CUES.gunshot!(o),
  gunCock: (o) => noise(o, 0.05, 0.2, 2400, 3),
  snort: (o) => noise(o, 0.35, 0.14, 500, 1),
  punch(o) {
    pluck(o, 84, 0.16, 0.34, 'sine');
    noise(o, 0.07, 0.28, 520, 1);
  },
  click: (o) => noise(o, 0.035, 0.14, 1800, 3),
  tap: (o) => pluck(o, 220, 0.1, 0.14),
};
export const synthCue = (sound: Sound, o: Out) => CUES[sound]?.(o);

/** Ketukan perdelapan yang sedang berjalan pada detik film `sec`. */
export const beatAt = (mood: MoodId, sec: number) => Math.floor((sec * MOODS[mood].bpm) / 30);
/** Mainkan satu ketukan perdelapan musik penanda. */
export function playBeat(mood: MoodId, beat: number, o: Out) {
  const m: Mood = MOODS[mood], len = 60 / m.bpm, bar = beat % 8, step = beat % m.notes.length;
  const hz = (root: number, semi: number) => root * 2 ** (semi / 12);
  if (bar === 0 || bar === 4) pluck(o, hz(m.rootHz / 2, bar === 0 ? 0 : m.dark ? -2 : -5), len * 1.4, 0.24, 'sine');
  if (bar % 2 === 0 || m.pulse) pluck(o, hz(m.rootHz * 2, m.notes[step]), len * (m.pulse ? 0.45 : 0.95), m.pulse ? 0.1 : 0.085);
  if (beat % 16 === 2 || beat % 16 === 10) pluck(o, hz(m.rootHz * 4, m.notes[(step + 2) % m.notes.length]), len * 1.6, 0.055, 'sine', 6);
  if (!m.pulse) return;
  if (bar === 0 || bar === 3 || bar === 6) pluck(o, 78, 0.14, 0.22, 'sine');
  if (bar === 2 || bar === 6) noise(o, 0.08, 0.09, 1400, 1.4);
}
