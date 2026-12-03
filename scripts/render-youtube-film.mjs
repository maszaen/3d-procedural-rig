/**
 * render-youtube-film.mjs — Exporter Resmi Video YouTube Long-Form 16:9 (1920×1080 @ 24 FPS + Audio WAV 48kHz Stereo + FFmpeg H.264/AAC).
 *
 * Pemakaian:
 *   • Export seluruh film 21 menit 40 detik (SC01–SC10 -> 1 file MP4 utuh):
 *       node scripts/render-youtube-film.mjs --full
 *   • Export 1 scene saja untuk uji cepat (mis. SC01 = index 0, SC08 = index 7):
 *       node scripts/render-youtube-film.mjs --scene 0 --max-sec 15
 *   • Hanya render master soundtrack WAV 48kHz (21 menit 40 detik, sangat cepat < 12 detik!):
 *       node scripts/render-youtube-film.mjs --audio-only
 *
 * Prasyarat: Vite dev server berjalan di http://localhost:5173/ (`npm run dev`) & `ffmpeg` terpasang.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = process.env.RIGMO_URL || 'http://localhost:5173/';
const OUT_DIR = path.resolve(process.cwd(), 'exports');
const FPS = 24;
const SAMPLE_RATE = 48000;

const args = process.argv.slice(2);
const audioOnly = args.includes('--audio-only');
const fullMode = args.includes('--full') || !args.includes('--scene');
const sceneArgIdx = args.indexOf('--scene');
const singleSceneIndex = sceneArgIdx >= 0 ? Math.max(0, Number(args[sceneArgIdx + 1] ?? 0)) : 0;
const maxSecIdx = args.indexOf('--max-sec');
const maxSecCap = maxSecIdx >= 0 ? Math.max(2, Number(args[maxSecIdx + 1] ?? 15)) : Infinity;

fs.mkdirSync(OUT_DIR, { recursive: true });

/* ═══════════════════════ 1. SYNTHESIZER MASTER SOUNDTRACK 48kHz STEREO WAV ═══════════════════════ */
const MOOD_SCALES = {
  frontier: { bpm: 84, rootHz: 146.83, notes: [0, 3, 5, 7, 10, 12, 10, 7], pulse: false, dark: false },
  ranch: { bpm: 96, rootHz: 196.0, notes: [0, 4, 7, 9, 12, 9, 7, 4], pulse: false, dark: false },
  chase: { bpm: 144, rootHz: 146.83, notes: [0, 0, 7, 10, 12, 10, 7, 5], pulse: true, dark: true },
  mystery: { bpm: 72, rootHz: 130.81, notes: [0, 1, 5, 7, 8, 7, 5, 1], pulse: false, dark: true },
  saloon: { bpm: 112, rootHz: 220.0, notes: [0, 4, 7, 11, 12, 9, 7, 4], pulse: false, dark: false },
  mine: { bpm: 66, rootHz: 110.0, notes: [0, 3, 6, 7, 10, 7, 6, 3], pulse: false, dark: true },
  climax: { bpm: 152, rootHz: 164.81, notes: [0, 3, 7, 10, 12, 15, 12, 7], pulse: true, dark: true },
  epilogue: { bpm: 78, rootHz: 174.61, notes: [0, 4, 7, 12, 14, 12, 9, 7], pulse: false, dark: false },
};

function semiToHz(root, s) {
  return root * Math.pow(2, s / 12);
}

function addPluck(L, R, startSec, freq, dur, amp, pan = 0, wave = 'tri') {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const len = Math.floor(dur * SAMPLE_RATE);
  const gL = amp * (0.5 - pan * 0.35);
  const gR = amp * (0.5 + pan * 0.35);
  let phase = 0;
  const dPhase = (2 * Math.PI * freq) / SAMPLE_RATE;
  for (let i = 0; i < len && s0 + i < L.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.012) * Math.exp((-t / dur) * 3.6);
    phase += dPhase;
    let v = 0;
    if (wave === 'sine') v = Math.sin(phase);
    else v = Math.sin(phase) * 0.72 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3) * 0.08;
    const s = v * env;
    L[s0 + i] += s * gL;
    R[s0 + i] += s * gR;
  }
}

function addNoiseHit(L, R, startSec, dur, amp, seed = 1) {
  const s0 = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const len = Math.floor(dur * SAMPLE_RATE);
  let st = seed >>> 0;
  let lp = 0;
  for (let i = 0; i < len && s0 + i < L.length; i++) {
    st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
    const raw = (st / 4294967296) * 2 - 1;
    lp = lp * 0.86 + raw * 0.14;
    const env = Math.exp((-i / len) * 4.2);
    const v = lp * env * amp;
    L[s0 + i] += v;
    R[s0 + i] += v;
  }
}

function renderSoundtrackWav(sceneMetaList, wavPath) {
  const totalSec = sceneMetaList.reduce((acc, sc) => acc + sc.renderSec, 0);
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  let cursorSec = 0;
  for (const sc of sceneMetaList) {
    const cfg = MOOD_SCALES[sc.audioMood] || MOOD_SCALES.frontier;
    const eighth = 60 / cfg.bpm / 2;
    const nBeats = Math.floor(sc.renderSec / eighth);
    for (let b = 0; b < nBeats; b++) {
      const t = cursorSec + b * eighth;
      const step = b % cfg.notes.length;
      const barPos = b % 8;
      if (barPos === 0 || barPos === 4) {
        const semi = barPos === 0 ? 0 : cfg.dark ? -2 : -5;
        addPluck(L, R, t, semiToHz(cfg.rootHz * 0.5, semi), eighth * 2.6, 0.24, 0, 'sine');
      }
      if (barPos % 2 === 0 || cfg.pulse) {
        const pan = barPos % 4 === 0 ? -0.35 : 0.35;
        addPluck(L, R, t, semiToHz(cfg.rootHz * 2, cfg.notes[step]), eighth * (cfg.pulse ? 0.9 : 1.8), 0.11, pan, 'tri');
      }
      if (b % 16 === 2 || b % 16 === 10) {
        addPluck(L, R, t, semiToHz(cfg.rootHz * 4, cfg.notes[(step + 2) % cfg.notes.length]), eighth * 3.0, 0.065, -0.2, 'sine');
      }
      if (cfg.pulse && (barPos === 0 || barPos === 3 || barPos === 6)) {
        addPluck(L, R, t, 76, 0.15, 0.22, 0, 'sine');
      }
      if (cfg.pulse && (barPos === 2 || barPos === 6)) {
        addNoiseHit(L, R, t, 0.07, 0.12, b + 17);
      }
    }

    for (const cue of sc.cues) {
      if (cue.sec > sc.renderSec) continue;
      const t = cursorSec + cue.sec;
      const g = cue.gain ?? 0.85;
      if (cue.sound === 'trainWhistle') {
        addPluck(L, R, t, 415.3, 1.4, 0.18 * g, -0.15, 'tri');
        addPluck(L, R, t, 523.25, 1.4, 0.14 * g, 0.15, 'tri');
        addPluck(L, R, t, 622.25, 1.3, 0.10 * g, 0, 'sine');
      } else if (cue.sound === 'bell' || cue.sound === 'chime') {
        addPluck(L, R, t, 587.33, 1.7, 0.22 * g, 0, 'sine');
        addPluck(L, R, t, 1174.66, 1.1, 0.09 * g, 0.2, 'sine');
      } else if (cue.sound === 'impact' || cue.sound === 'doorSlam' || cue.sound === 'thunder') {
        addPluck(L, R, t, 62, 0.35, 0.38 * g, 0, 'sine');
        addNoiseHit(L, R, t, cue.sound === 'thunder' ? 1.1 : 0.22, 0.28 * g, Math.floor(t * 100));
      } else if (cue.sound === 'horseWhinny') {
        addPluck(L, R, t, 680, 0.45, 0.16 * g, 0.1, 'tri');
        addPluck(L, R, t + 0.12, 460, 0.45, 0.12 * g, -0.1, 'tri');
      } else {
        addPluck(L, R, t, 1180, 0.28, 0.13 * g, 0, 'sine');
      }
    }
    cursorSec += sc.renderSec;
  }

  // Tulis PCM 16-bit Stereo WAV standar 48kHz
  const dataBytes = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < totalSamples; i++) {
    const l = Math.max(-1, Math.min(1, Math.tanh(L[i] * 1.15)));
    const r = Math.max(-1, Math.min(1, Math.tanh(R[i] * 1.15)));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(wavPath, buf);
  console.log(`✓ Master Audio WAV ditulis (${totalSec.toFixed(1)}s @ 48kHz Stereo): ${wavPath}`);
}

/* ═══════════════════════ 2. CHROME CDP + FFMPEG 1920×1080 MP4 PIPELINE ═══════════════════════ */
const PORT = 9512;
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rigmo-yt-export-'));
const chromeProc = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${userDir}`,
  '--headless=new',
  '--no-sandbox',
  '--window-size=1920,1080',
  URL,
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let wsUrl = null;
  for (let i = 0; i < 60; i++) {
    await sleep(180);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find((p) => p.type === 'page' && String(p.url || '').includes('5173'));
      if (page?.webSocketDebuggerUrl) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {}
  }
  if (!wsUrl) throw new Error('Gagal terhubung ke Chrome CDP. Pastikan `npm run dev` aktif di localhost:5173.');

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let seq = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const id = seq++;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await sleep(2200);

  // Muat pack NO. 9 TO NOWHERE & ambil daftar scene + metadata audio
  const filmMetaRes = await send('Runtime.evaluate', {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      for (let i = 0; i < 160 && !window.rigmo?.session; i++) await new Promise(r => setTimeout(r, 80));
      const { session } = window.rigmo;
      session.loadBuiltinPack('no9_film');
      session.setStudioMode('animate');
      session.setViewMode('viewfinder', false);
      session.showOverlays = false;
      session.showPiP = false;
      session.pause();
      return session.file.projects.map((p, idx) => ({
        idx,
        id: p.id,
        title: p.title,
        durationFrames: p.duration,
        durationSec: p.duration / ${FPS},
        audioMood: p.audioMood || 'frontier',
        cues: p.aiStage.keys
          .filter((k) => k.kind === 'sound')
          .map((k) => ({ sec: k.frame / ${FPS}, sound: k.sound, gain: k.gain })),
      }));
    })()`,
  });

  const allScenes = filmMetaRes.result?.value || [];
  const selectedScenes = (fullMode ? allScenes : [allScenes[singleSceneIndex]].filter(Boolean)).map((sc) => ({
    ...sc,
    renderFrames: Math.min(sc.durationFrames, Math.round(maxSecCap * FPS)),
    renderSec: Math.min(sc.durationSec, maxSecCap),
  }));

  const tag = fullMode ? 'no9_to_nowhere_full_21m40s' : `no9_sc${String(singleSceneIndex + 1).padStart(2, '0')}_preview`;
  const wavPath = path.join(OUT_DIR, `${tag}.wav`);
  renderSoundtrackWav(selectedScenes, wavPath);

  if (audioOnly) {
    console.log('Selesai (--audio-only).');
    process.exit(0);
  }

  const mp4Path = path.join(OUT_DIR, `${tag}_1080p.mp4`);
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-i', wavPath,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-movflags', '+faststart',
      '-shortest',
      mp4Path,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );

  for (const sc of selectedScenes) {
    console.log(`► Rendering ${sc.title} (${sc.renderFrames} frames @ ${FPS} FPS)...`);
    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        const { session } = window.rigmo;
        session.selectProject(${JSON.stringify(sc.id)});
        session.setViewMode('viewfinder', false);
        session.showOverlays = false;
        session.showPiP = false;
        session.seek(0);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()`,
    });

    for (let f = 0; f < sc.renderFrames; f++) {
      await send('Runtime.evaluate', {
        awaitPromise: true,
        expression: `(async () => {
          window.rigmo.session.seek(${f});
          await new Promise(r => requestAnimationFrame(r));
        })()`,
      });
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const ok = ff.stdin.write(Buffer.from(shot.data, 'base64'));
      if (!ok) await new Promise((r) => ff.stdin.once('drain', r));
      if (f % 120 === 0) {
        console.log(`   [${sc.id}] frame ${f}/${sc.renderFrames}`);
      }
    }
  }

  ff.stdin.end();
  await new Promise((res) => ff.on('close', res));
  console.log(`✓ Video YouTube 1080p MP4 selesai dirender: ${mp4Path}`);
} finally {
  try {
    chromeProc.kill();
  } catch {}
}
void spawnSync;
