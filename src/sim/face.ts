/**
 * face.ts — Wajah kartun prosedural (bukan stop-motion): semua bentuk digambar dari PARAMETER KONTINU
 * yang digerakkan pegas teredam-kritis, sehingga perpindahan ekspresi & ucapan AIUEO selalu berupa tween halus.
 *
 *  Mata  : oval hitam pejal ↔ cincin putih dengan pupil yang melirik (excited) atau mengecil (tegang) ↔ lengkung senyum,
 *          kelopak atas rata (sinis/malas), arah lirik, kedip otomatis deterministik.
 *  Alis  : lengkung tinta tebal — tinggi, miring (dalam naik = sedih, dalam turun = marah), lengkungan.
 *  Mulut : lebar, bukaan, lengkung (senyum ↔ sedih), miring (seringai sinis), kebulatan (U/O), gigi, lidah.
 *
 * FaceRig menghaluskan pose dari waktu simulasi. FaceView menggambar fitur pada kepala.
 */
import { Spring, clamp, lerp, smoothstep } from './mathx';

export type Expression =
  | 'neutral'
  | 'smile'
  | 'excited'
  | 'smirk'
  | 'sad'
  | 'shock'
  | 'surprise'
  | 'attentive'
  | 'focus'
  | 'lookUp'
  | 'reading'
  | 'angry'
  | 'serious'
  | 'fear'
  | 'tense'
  /** pingsan / tak sadar: mata terpejam, rahang sedikit lepas */
  | 'faint';

export type Viseme = 'rest' | 'A' | 'I' | 'U' | 'E' | 'O' | 'M';

export const EXPRESSIONS: Expression[] = ['neutral', 'smile', 'excited', 'smirk', 'sad', 'shock', 'surprise', 'attentive', 'focus', 'lookUp', 'reading', 'angry', 'serious', 'fear', 'tense', 'faint'];
export const VISEMES: Viseme[] = ['A', 'I', 'U', 'E', 'O', 'M', 'rest'];

/** Semua parameter wajah (satuan ternormalisasi; digambar di FaceView). */
export interface FaceParams {
  /** bukaan mata 0 (tertutup) .. 1 */
  eyeOpen: number;
  /** 0 = oval hitam pejal, 1 = cincin putih + pupil */
  eyeRing: number;
  /** ukuran mata keseluruhan */
  eyeSize: number;
  /** ukuran pupil (mode cincin) */
  pupil: number;
  /** 0..1 mata berubah jadi lengkung ^ */
  happy: number;
  /** kelopak atas rata 0..1 (kiri/kanan karakter) */
  lidL: number;
  lidR: number;
  /** arah lirik −1..1 */
  lookX: number;
  lookY: number;
  /** Rotasi kepala otomatis dalam derajat. Override FK/IK tetap diutamakan. */
  pitch: number;
  roll: number;
  /** alis: tinggi −1..1, miring −1 (dalam turun/marah) .. 1 (dalam naik/sedih), lengkungan 0..1 */
  browYL: number;
  browYR: number;
  browTiltL: number;
  browTiltR: number;
  browCurve: number;
  /** mulut */
  mouthW: number;
  mouthOpen: number;
  /** −1 sedih .. 1 senyum */
  mouthCurve: number;
  /** −1..1 sudut kiri/kanan terangkat (seringai) */
  mouthSkew: number;
  /** 0 = celah lebar, 1 = bulat (U/O) */
  mouthRound: number;
  teeth: number;
  tongue: number;
}

/** Tambahan kartun, semuanya 0 bila tidak disebut. Dipakai mesin akting (`src/sim/acting`), tidak mengubah wajah biasa. */
export interface FaceExtra {
  /** gigi terkatup rapat */
  grit: number;
  /** bibir bergelombang (gemetar, mau menangis) */
  wave: number;
  /** lidah menjulur, lebih dari 1 = panjang */
  lick: number;
  /** ujung lidah ke kiri (+) atau kanan (−) karakter */
  lickX: number;
  drool: number;
  tear: number;
  sweat: number;
  blush: number;
  /** mata berputar */
  dizzy: number;
  /** kilau di pupil, 1 = berbinar */
  spark: number;
  /** pipi menggembung */
  puff: number;
  /** kelopak bawah naik: menyipit, menahan tawa, mengejan */
  under: number;
  /** kelopak atas miring: turun ke hidung − (galak), turun ke luar + (memelas) */
  slant: number;
  /** jam gerak kecil di wajah: gelombang bibir, pusing, tetes */
  phase: number;
}

const BASE: FaceParams = {
  eyeOpen: 1,
  eyeRing: 0,
  eyeSize: 1,
  pupil: 1,
  happy: 0,
  lidL: 0.82,
  lidR: 0.82,
  lookX: 0,
  lookY: 0,
  pitch: 0,
  roll: 0,
  browYL: 0,
  browYR: 0,
  browTiltL: 0,
  browTiltR: 0,
  browCurve: 0.35,
  mouthW: 0.24,
  mouthOpen: 0.09,
  mouthCurve: 0.4,
  mouthSkew: 0,
  mouthRound: 0,
  teeth: 0,
  tongue: 0,
};

/** Target tiap ekspresi (hanya field yang berbeda dari BASE). */
const PRESETS: Record<Expression, Partial<FaceParams>> = {
  neutral: {},
  smile: {
    lidL: 0, lidR: 0, happy: 1, browYL: 0.45, browYR: 0.45, browCurve: 0.8,
    mouthW: 1, mouthOpen: 0.72, mouthCurve: 1, teeth: 1,
  },
  excited: {
    lidL: 0, lidR: 0, eyeRing: 1, pupil: 1.18, lookX: 0.48, lookY: 0.68,
    browYL: 0.68, browYR: 0.68, browCurve: 0.78, mouthW: 0.25, mouthOpen: 0.26, mouthCurve: 0.8, roll: 3,
  },
  smirk: {
    lidL: 0.87, lidR: 0.98, lookX: 0.28,
    browYL: 0.65, browYR: -0.18, browTiltL: -0.2, browTiltR: 0.1,
    mouthW: 0.36, mouthOpen: 0.12, mouthCurve: 0.65, mouthSkew: -0.9, roll: 3,
  },
  sad: { browTiltL: 0.85, browTiltR: 0.85, lookY: -0.55, eyeOpen: 0.86, mouthOpen: 0, mouthCurve: -0.85 },
  faint: { eyeOpen: 0.02, lookY: -0.4, browTiltL: 0.35, browTiltR: 0.35, mouthOpen: 0.14, mouthRound: 0.3, mouthCurve: -0.25 },
  shock: {
    lidL: 0, lidR: 0, eyeRing: 1, eyeSize: 1.1, pupil: 0.65,
    browYL: 0.55, browYR: 0.9, mouthW: 0.19, mouthOpen: 0.29, mouthRound: 0.88, mouthCurve: 0, mouthSkew: 0.58,
  },
  surprise: {
    lidL: 0, lidR: 0, eyeSize: 1.1, browYL: 0.88, browYR: 0.88, browTiltL: 0.85, browTiltR: 0.85,
    mouthW: 0.57, mouthOpen: 0.98, mouthRound: 1, mouthCurve: 0, teeth: 0.62, tongue: 0.8, roll: 7,
  },
  attentive: {
    lidL: 0.44, lidR: 0.44, browYL: 0.08, browYR: 0.06, mouthW: 0.31, mouthOpen: 0, mouthCurve: -0.05,
  },
  focus: {
    lidL: 0, lidR: 0, lookY: 0.24, browYL: 0.26, browYR: 0.26, browCurve: 0.2,
    mouthW: 0.22, mouthOpen: 0.23, mouthCurve: 0.55, pitch: 4, roll: 18,
  },
  lookUp: {
    lidL: 0.84, lidR: 0.84, lookX: 0.35, lookY: 0.95, browYL: 0.3, browYR: 0.2,
    mouthW: 0.26, mouthOpen: 0.21, mouthCurve: 0.63, mouthSkew: -0.3, pitch: 11, roll: 9,
  },
  reading: {
    lidL: 0.91, lidR: 0.91, lookY: -0.82, browYL: 0.18, browYR: 0.15,
    mouthW: 0.23, mouthOpen: 0.24, mouthCurve: 0.52, pitch: -6,
  },
  angry: { browTiltL: -1, browTiltR: -1, browYL: -0.45, browYR: -0.45, browCurve: 0.1, mouthW: 0.4, mouthOpen: 0, mouthCurve: -0.55 },
  /** Serius & bertekad: alis turun lurus, mata sedikit menyipit, mulut datar tertutup (tanpa senyum, tanpa marah berlebihan). */
  serious: {
    lidL: 0.82, lidR: 0.82, browTiltL: -0.45, browTiltR: -0.45, browYL: -0.25, browYR: -0.25, browCurve: 0,
    mouthW: 0.34, mouthOpen: 0, mouthCurve: -0.18,
  },
  /** Takut/terancam: alis dalam terangkat, mata melebar, mulut sedikit terbuka datar. */
  fear: {
    lidL: 0, lidR: 0, eyeSize: 1.06, browTiltL: 0.9, browTiltR: 0.9, browYL: 0.5, browYR: 0.5,
    mouthW: 0.3, mouthOpen: 0.22, mouthCurve: -0.35,
  },
  /** Tegang & waspada (mengendap): pandangan tajam ke samping, rahang mengatup, alis menekan. */
  tense: {
    lidL: 0.78, lidR: 0.78, lookX: 0.35, browTiltL: -0.3, browTiltR: -0.3, browYL: -0.12, browYR: -0.12,
    mouthW: 0.28, mouthOpen: 0, mouthCurve: -0.3,
  },
};

/** Bentuk mulut tiap vokal/konsonan (lebar, bukaan, kebulatan, gigi). */
const VISEME_SHAPE: Record<Viseme, { w: number; open: number; round: number; teeth: number }> = {
  rest: { w: 0.5, open: 0, round: 0, teeth: 0 },
  A: { w: 0.72, open: 0.95, round: 0.15, teeth: 0.2 },
  I: { w: 0.95, open: 0.28, round: 0, teeth: 0.85 },
  U: { w: 0.3, open: 0.34, round: 1, teeth: 0 },
  E: { w: 0.82, open: 0.5, round: 0.05, teeth: 0.55 },
  O: { w: 0.48, open: 0.75, round: 1, teeth: 0 },
  M: { w: 0.55, open: 0, round: 0, teeth: 0 },
};

type Key = keyof FaceParams;
const KEYS = Object.keys(BASE) as Key[];
/** kekakuan pegas per kelompok: mulut paling gesit (ucapan), alis & mata sedang */
const OMEGA: Partial<Record<Key, number>> = { mouthW: 28, mouthOpen: 32, mouthRound: 28, teeth: 26, mouthCurve: 16, mouthSkew: 14 };

interface SpeechFrame {
  v: Viseme;
  t: number; // waktu mulai (s, relatif awal ucapan)
}
/**
 * Lip-sync dari huruf: vokal → A I U E O, m/b/p → bibir rapat, konsonan lain → celah kecil,
 * spasi & tanda baca → jeda. rate = pengali kecepatan bicara.
 */
function speechFrames(text: string, rate = 1) {
  const frames: SpeechFrame[] = [];
  let t = 0;
  const push = (v: Viseme, dur: number) => {
    frames.push({ v, t });
    t += dur / Math.max(0.2, rate);
  };
  for (const ch of text.toLowerCase()) {
    if ('aiueo'.includes(ch)) push(ch.toUpperCase() as Viseme, 0.13);
    else if (ch === 'y') push('I', 0.08);
    else if (ch === 'w') push('U', 0.08);
    else if ('mbp'.includes(ch)) push('M', 0.07);
    else if (/[a-z]/.test(ch)) push('E', 0.05);
    else if (ch === ' ') push('rest', 0.06);
    else if (/[.,!?;:]/.test(ch)) push('rest', 0.28);
  }
  push('rest', 0.05);
  return { frames, length: t };
}
/** Lama ucapan dalam detik, dipakai timeline untuk durasi subtitle. */
export function speechSeconds(text: string, rate = 1) {
  return speechFrames(text, rate).length;
}
/** Satu baris dialog pada timeline, waktu dalam detik scene. */
export interface ScriptLine {
  text: string;
  start: number;
  rate?: number;
  /** Durasi audio suara asli (detik). Bila diisi, viseme diregangkan tepat ke durasi ini. */
  duration?: number;
  /** Envelope energi audio per 20 ms (0..3). Bila diisi, bukaan mulut mengikuti suara (tertutup saat jeda). */
  levels?: number[];
}
interface TimedSpeech {
  start: number;
  end: number;
  frames: SpeechFrame[];
  levels?: number[];
}
const LEVEL_BIN_SEC = 0.02;
/** Envelope 0..1 dihaluskan (rata-rata 3 bin) pada waktu lokal ucapan. */
function envelopeAt(levels: number[], local: number) {
  const i = Math.floor(local / LEVEL_BIN_SEC);
  let sum = 0;
  let n = 0;
  for (let j = i - 1; j <= i + 1; j++) {
    if (j < 0 || j >= levels.length) continue;
    sum += levels[j];
    n++;
  }
  return n ? sum / n / 3 : 0;
}

export class FaceRig {
  /** parameter yang sudah dihaluskan (dibaca FaceView) */
  readonly p: FaceParams = { ...BASE };
  /** versi keluaran; naik saat parameter berubah cukup besar (FaceView menggambar ulang hanya bila berubah) */
  version = 0;

  private springs = {} as Record<Key, Spring>;
  private expr: Expression = 'neutral';
  private exprW = 1;
  private viseme: Viseme = 'rest';
  private visemeW = 0;
  /** Obrolan tanpa suara (0..1): mulut bergerak prosedural seperti sedang bicara. */
  mumble = 0;
  private speech: SpeechFrame[] = [];
  private speechT = 0;
  private speechEnd = 0;
  private time = 0;
  private last: FaceParams = { ...BASE };
  private prevExpr: Expression = 'neutral';
  private prevW = 1;
  private changedAt = -1e9;
  private script: TimedSpeech[] = [];

  constructor() {
    for (const k of KEYS) this.springs[k] = new Spring(BASE[k]);
  }

  /** Ekspresi target (intensity 0..1 = seberapa jauh dari netral). */
  setExpression(e: Expression, intensity = 1, at?: number) {
    const w = clamp(intensity, 0, 1.5);
    // `at` (detik scene) membuat sampleAt() men-tween dari ekspresi sebelumnya.
    if (at !== undefined && (e !== this.expr || w !== this.exprW)) {
      this.prevExpr = this.expr;
      this.prevW = this.exprW;
      this.changedAt = at;
    }
    this.expr = e;
    this.exprW = w;
  }
  get expression() {
    return this.expr;
  }

  /** Pose mulut manual (A I U E O M), tanpa teks. weight 0 = kembali ke mulut ekspresi. */
  setViseme(v: Viseme, weight = 1) {
    this.viseme = v;
    this.visemeW = v === 'rest' ? 0 : clamp(weight, 0, 1);
  }

  /**
   * Ucapkan teks (lip-sync dari huruf): vokal → A I U E O, m/b/p → bibir rapat, konsonan lain → celah kecil,
   * spasi & tanda baca → jeda. rate = pengali kecepatan bicara.
   */
  say(text: string, rate = 1) {
    const { frames, length } = speechFrames(text, rate);
    this.speech = frames;
    this.speechT = 0;
    this.speechEnd = length;
  }
  /** Dialog timeline: dibaca sampleAt() berdasarkan waktu scene, jadi bisa diloncati ke frame mana pun. */
  setScript(lines: ScriptLine[]) {
    this.script = lines.map((l) => {
      if (l.duration && l.duration > 0.1) {
        const natural = speechFrames(l.text, 1).length;
        const { frames } = speechFrames(l.text, natural / l.duration);
        return { start: l.start, end: l.start + l.duration, frames, levels: l.levels };
      }
      const { frames, length } = speechFrames(l.text, l.rate);
      return { start: l.start, end: l.start + length, frames };
    });
  }
  get speaking() {
    return this.speech.length > 0 && this.speechT < this.speechEnd;
  }
  stopSpeaking() {
    this.speech = [];
  }

  /** Kedip deterministik: interval 2.6–4.4 s dari hash waktu, durasi 0.14 s; kadang kedip ganda. */
  private blinkAmount(t: number) {
    const period = 3.5;
    const k = Math.floor(t / period);
    const h = Math.abs(Math.sin(k * 127.1 + 311.7) * 43758.5453) % 1;
    const start = k * period + 0.9 * h;
    const d = t - start;
    const one = (x: number) => (x < 0 || x > 0.14 ? 0 : Math.sin((x / 0.14) * Math.PI));
    let b = one(d);
    if (h > 0.8) b = Math.max(b, one(d - 0.22));
    return b;
  }

  update(dt: number) {
    this.time += dt;
    const target: FaceParams = { ...BASE };
    const pre = PRESETS[this.expr];
    for (const k of KEYS) {
      const v = pre[k];
      if (v !== undefined) target[k] = lerp(BASE[k], v, this.exprW);
    }

    // ucapan / viseme manual: bentuk mulut menimpa mulut ekspresi, lengkung senyum dipertahankan separuh
    let vis: Viseme = this.viseme;
    let vw = this.visemeW;
    if (this.speech.length) {
      this.speechT += dt;
      if (this.speechT >= this.speechEnd) this.speech = [];
      else {
        let cur = this.speech[0];
        for (const f of this.speech) if (f.t <= this.speechT) cur = f;
        vis = cur.v;
        vw = 1;
      }
    }
    if (vw > 0) {
      const s = VISEME_SHAPE[vis];
      target.mouthW = lerp(target.mouthW, s.w, vw);
      target.mouthOpen = lerp(target.mouthOpen, s.open, vw);
      target.mouthRound = lerp(target.mouthRound, s.round, vw);
      target.teeth = lerp(target.teeth, s.teeth, vw);
      target.tongue = lerp(target.tongue, vis === 'A' || vis === 'O' ? 0.8 : 0, vw);
      target.mouthCurve *= 1 - 0.5 * vw;
      target.mouthSkew *= 1 - 0.6 * vw;
    }

    // kedip (tidak saat mata ^ senang)
    const blink = this.blinkAmount(this.time) * (1 - target.happy);
    target.eyeOpen *= 1 - 0.94 * blink;

    for (const k of KEYS) {
      const om = OMEGA[k] ?? 12;
      // kedip harus cepat: bukaan mata pakai pegas kaku
      this.p[k] = this.springs[k].update(target[k], k === 'eyeOpen' ? 40 : om, dt);
    }

    let changed = false;
    for (const k of KEYS) {
      if (Math.abs(this.p[k] - this.last[k]) > 0.002) {
        changed = true;
        break;
      }
    }
    if (changed) {
      Object.assign(this.last, this.p);
      this.version++;
    }
  }

  /** Sample langsung untuk playhead editor yang bisa meloncat ke frame mana pun. */
  sampleAt(seconds: number) {
    const preset = PRESETS[this.expr], before = PRESETS[this.prevExpr];
    // Perpindahan ekspresi 0.35 s dengan ease in-out, bukan lompatan.
    const mix = smoothstep(this.changedAt, this.changedAt + 0.35, seconds);
    const t = this.p;
    for (const k of KEYS) {
      const from = lerp(BASE[k], before[k] ?? BASE[k], this.prevW);
      t[k] = lerp(from, lerp(BASE[k], preset[k] ?? BASE[k], this.exprW), mix);
    }
    const line = this.script.find((l) => seconds >= l.start && seconds < l.end);
    if (line) {
      const local = seconds - line.start;
      let i = 0;
      while (i + 1 < line.frames.length && line.frames[i + 1].t <= local) i++;
      const cur = VISEME_SHAPE[line.frames[i].v], prev = VISEME_SHAPE[i > 0 ? line.frames[i - 1].v : 'rest'];
      const k = smoothstep(0, 0.06, local - line.frames[i].t);
      const vw = smoothstep(0, 0.05, local) * (1 - smoothstep(line.end - line.start - 0.08, line.end - line.start, local));
      // Dengan envelope audio: jeda = bibir hampir rapat, suara keras = bukaan penuh.
      const env = line.levels ? envelopeAt(line.levels, local) : 1;
      const openMul = line.levels ? (env < 0.05 ? 0.08 : 0.35 + 0.75 * env) : 1;
      const shape = (key: 'w' | 'open' | 'round' | 'teeth') => {
        const v = lerp(prev[key], cur[key], k);
        return key === 'open' ? v * openMul : v;
      };
      // Bentuk mulut ucapan sedikit lebih kecil dari mulut ekspresi agar tidak mendominasi wajah.
      t.mouthW = lerp(t.mouthW, shape('w') * 0.8, vw);
      t.mouthOpen = lerp(t.mouthOpen, shape('open') * 0.62, vw);
      t.mouthRound = lerp(t.mouthRound, shape('round'), vw);
      t.teeth = lerp(t.teeth, shape('teeth'), vw);
      const tongue = (v: Viseme) => (v === 'A' || v === 'O' ? 0.6 : 0);
      t.tongue = lerp(t.tongue, lerp(tongue(line.frames[Math.max(0, i - 1)].v), tongue(line.frames[i].v), k), vw);
      t.mouthCurve *= 1 - 0.45 * vw;
      t.mouthSkew *= 1 - 0.6 * vw;
      // Anggukan kecil dan alis yang ikut naik pada vokal terbuka.
      t.pitch += vw * (2.2 * Math.sin(local * 10.1) + 1.2 * Math.sin(local * 4.3));
      t.roll += vw * 1.6 * Math.sin(local * 4.4 + 1);
      const lift = vw * 0.12 * shape('open');
      t.browYL += lift;
      t.browYR += lift;
    } else if (this.mumble > 0.01) {
      // Bicara tanpa audio: bukaan mulut berirama suku kata + jeda antar-frasa, anggukan kecil.
      const syl = Math.abs(Math.sin(seconds * 10.7) * Math.sin(seconds * 3.9 + 0.6));
      const phrase = smoothstep(-0.35, 0.2, Math.sin(seconds * 1.25 + 0.4));
      const w = this.mumble * phrase;
      t.mouthOpen = lerp(t.mouthOpen, 0.12 + 0.4 * syl, w);
      t.mouthW = lerp(t.mouthW, 0.72 + 0.18 * Math.sin(seconds * 6.1), w);
      t.mouthCurve *= 1 - 0.3 * w;
      t.pitch += w * (2.0 * Math.sin(seconds * 9.3) + 1.1 * Math.sin(seconds * 3.7));
      t.browYL += w * 0.06 * syl;
      t.browYR += w * 0.06 * syl;
    }
    const blink = this.blinkAmount(seconds) * (1 - clamp(t.happy, 0, 1));
    t.eyeOpen *= 1 - 0.94 * blink;
    let changed = false;
    for (const k of KEYS) if (Math.abs(t[k] - this.last[k]) > 0.002) changed = true;
    if (changed) { Object.assign(this.last, this.p); this.version++; }
  }
}
