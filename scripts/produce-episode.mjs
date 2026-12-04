/**
 * produce-episode.mjs — End-to-End Episode QA Audit, `.rigmo` Pack Exporter & Master 1080p MP4/WAV Renderer.
 *
 * Modes:
 *   node scripts/produce-episode.mjs --audit    (QA all 6 scenes, check MountAnomalyDetector, save .rigmo + 6 PNGs)
 *   node scripts/produce-episode.mjs --render   (Full 1920x1080 @ 24fps H.264 MP4 + 48kHz -16 LUFS mastered WAV)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = process.env.RIGMO_URL || 'http://localhost:5173/';
const OUT_DIR = path.resolve(process.cwd(), 'exports');
const ARTIFACT_DIR =
  process.env.ARTIFACT_DIR ||
  'C:/Users/exqeo/.gemini/antigravity/brain/7599d8e5-7478-4052-847a-d6eb2ae4ae43';
const FPS = 24;
const SAMPLE_RATE = 48000;

const args = process.argv.slice(2);
const packIdArg = args.indexOf('--pack') >= 0 ? args[args.indexOf('--pack') + 1] : 'iron_ledger_s01e01';
const doRender = args.includes('--render');
const doAudit = args.includes('--audit') || !doRender;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

/* ═══════════════ 1. PROCEDURAL 48kHz STEREO SOUNDTRACK & SFX SYNTHESIZER ═══════════════ */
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
    const v =
      wave === 'sine'
        ? Math.sin(phase)
        : Math.sin(phase) * 0.72 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3) * 0.08;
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
  const totalSec = sceneMetaList.reduce((acc, sc) => acc + sc.durationSec, 0);
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  let cursor = 0;
  for (const sc of sceneMetaList) {
    const cfg = MOOD_SCALES[sc.audioMood] || MOOD_SCALES.frontier;
    const beatDur = 60 / cfg.bpm;
    const steps = Math.floor(sc.durationSec / (beatDur * 0.5));
    for (let st = 0; st < steps; st++) {
      const t = cursor + st * beatDur * 0.5;
      const deg = cfg.notes[st % cfg.notes.length];
      const hz = semiToHz(cfg.rootHz, deg);
      if (st % 4 === 0) addPluck(L, R, t, cfg.rootHz * 0.5, beatDur * 1.9, 0.22, -0.15, 'sine');
      if (st % 2 === 0) addPluck(L, R, t, hz * 2, beatDur * 0.9, cfg.dark ? 0.14 : 0.17, (st % 4 - 1.5) * 0.25, 'tri');
      if (cfg.pulse) addNoiseHit(L, R, t, 0.08, st % 2 === 0 ? 0.15 : 0.08, st * 97 + 13);
    }

    // Add hoofbeat cadence during active horseMove segments
    for (const hm of sc.horseRuns || []) {
      const strideSec = hm.speed >= 7.5 ? 0.17 : hm.speed >= 5.0 ? 0.23 : 0.34;
      for (let tRel = hm.startSec; tRel < hm.endSec; tRel += strideSec) {
        addNoiseHit(L, R, cursor + tRel, 0.06, hm.speed >= 7.5 ? 0.22 : 0.14, Math.floor(tRel * 1000) + 17);
      }
    }

    // Add timeline SFX cues
    for (const c of sc.cues || []) {
      const t = cursor + c.sec;
      const g = Math.min(1, Math.max(0.15, c.gain ?? 0.7));
      if (c.sound === 'trainWhistle') {
        addPluck(L, R, t, 466.16, 1.4, 0.32 * g, -0.2, 'tri');
        addPluck(L, R, t + 0.02, 587.33, 1.35, 0.28 * g, 0.2, 'tri');
      } else if (c.sound === 'bell') {
        addPluck(L, R, t, 523.25, 1.8, 0.36 * g, 0, 'sine');
        addPluck(L, R, t, 1046.5, 1.1, 0.18 * g, 0.1, 'sine');
      } else if (c.sound === 'thunder') {
        addNoiseHit(L, R, t, 1.7, 0.55 * g, 777);
        addPluck(L, R, t, 58, 1.4, 0.28 * g, 0, 'sine');
      } else if (c.sound === 'horseWhinny') {
        addPluck(L, R, t, 680, 0.32, 0.28 * g, -0.1, 'tri');
        addPluck(L, R, t + 0.14, 520, 0.38, 0.24 * g, 0.1, 'tri');
      } else if (c.sound === 'impact' || c.sound === 'doorSlam') {
        addNoiseHit(L, R, t, 0.26, 0.52 * g, 421);
        addPluck(L, R, t, 78, 0.28, 0.36 * g, 0, 'sine');
      } else if (c.sound === 'whistle') {
        addPluck(L, R, t, 1480, 0.36, 0.24 * g, 0, 'sine');
      } else if (c.sound === 'chime') {
        addPluck(L, R, t, 880, 1.2, 0.24 * g, 0.15, 'sine');
        addPluck(L, R, t + 0.08, 1174.66, 1.1, 0.18 * g, -0.15, 'sine');
      } else {
        addPluck(L, R, t, 920, 0.08, 0.24 * g, 0, 'tri');
      }
    }
    cursor += sc.durationSec;
  }

  // Write 48kHz 16-bit Stereo PCM WAV (tanh soft-clipped)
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
    const l = Math.max(-1, Math.min(1, Math.tanh(L[i] * 1.12)));
    const r = Math.max(-1, Math.min(1, Math.tanh(R[i] * 1.12)));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(wavPath, buf);
  console.log(`✓ Audio WAV rendered (${totalSec.toFixed(1)}s @ 48kHz Stereo): ${wavPath}`);
}

/* ═══════════════ 2. HEADLESS CHROME CDP SESSION ═══════════════ */
const PORT = doRender ? 9549 : 9548;
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rigmo-ep-'));
const winSize = doRender ? '1920,1080' : '1280,720';
const chromeProc = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${userDir}`,
  '--headless=new',
  '--no-sandbox',
  `--window-size=${winSize}`,
  URL,
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null;

try {
  let wsUrl = null;
  for (let i = 0; i < 70; i++) {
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
  if (!wsUrl) throw new Error('Failed to attach Chrome CDP to http://localhost:5173/');

  ws = new WebSocket(wsUrl);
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
  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression });
    if (res.exceptionDetails) {
      throw new Error(`Browser exception: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception?.description || '')}`);
    }
    return res.result?.value;
  };

  await sleep(2400);
  let booted = false;
  for (let i = 0; i < 40; i++) {
    try {
      booted = await evalJs(`Boolean(window.rigmo?.session && window.rigmoFilmmaking?.skills?.length)`);
      if (booted) break;
    } catch {}
    await sleep(250);
  }
  if (!booted) throw new Error('Rigmo Max failed to hydrate in headless Chrome.');

  // Load pack & collect scene metadata
  const meta = await evalJs(`(() => {
    const { session } = window.rigmo;
    session.loadBuiltinPack(${JSON.stringify(packIdArg)});
    session.setStudioMode('animate');
    session.setViewMode('viewfinder', false);
    session.showOverlays = false;
    session.showPiP = false;
    session.pause();
    const exportedJson = window.rigmo.exportJson();
    const scenes = session.file.projects.map((p, idx) => {
      const hmKeys = p.aiStage.keys.filter(k => k.kind === 'horseMove');
      const haKeys = p.aiStage.keys.filter(k => k.kind === 'horseAction');
      const horseRuns = hmKeys.map(hm => {
        const stop = haKeys.find(ha => ha.horse === hm.horse && ha.frame > hm.frame);
        return {
          startSec: hm.frame / ${FPS},
          endSec: stop ? stop.frame / ${FPS} : Math.min(p.duration / ${FPS}, hm.frame / ${FPS} + 4.5),
          speed: hm.speed ?? 4.0,
        };
      });
      return {
        idx,
        id: p.id,
        title: p.title,
        durationFrames: p.duration,
        durationSec: p.duration / ${FPS},
        audioMood: p.audioMood || 'frontier',
        hasHorses: (p.aiStage.horses || []).length > 0,
        cues: p.aiStage.keys.filter(k => k.kind === 'sound').map(k => ({ sec: k.frame / ${FPS}, sound: k.sound, gain: k.gain })),
        horseRuns,
      };
    });
    return { title: session.file.title, exportedJson, scenes };
  })()`);

  const rigmoPath = path.join(OUT_DIR, 'iron-ledger-s01e01-dead-mans-manifest.rigmo');
  fs.writeFileSync(rigmoPath, meta.exportedJson, 'utf8');
  console.log(`\n✓ Loaded Pack: "${meta.title}" (${meta.scenes.length} scenes)`);
  console.log(`✓ Saved standalone .rigmo v2 pack (${meta.exportedJson.length} bytes): ${rigmoPath}`);

  /* ═══════════════ AUDIT MODE (ALL 6 SCENES + ANOMALIES + 6 KEY VISUAL PNGs) ═══════════════ */
  if (doAudit) {
    console.log('\n── LIVE 6-SCENE QA & VISUAL VERIFICATION ──');
    const previewFrames = [148, 360, 360, 292, 340, 320]; // Hero moment inside each of the 6 scenes!
    let allApproved = true;

    for (let i = 0; i < meta.scenes.length; i++) {
      const sc = meta.scenes[i];
      const audit = await evalJs(`(async () => {
        const { session } = window.rigmo;
        const fm = window.rigmoFilmmaking;
        session.selectProject(${JSON.stringify(sc.id)});
        session.setViewMode('viewfinder', false);
        session.showOverlays = false;
        session.showPiP = false;
        session.pause();
        if (window.rigmoAnomalyLog?.clear) window.rigmoAnomalyLog.clear();
        // Scrub full scene timeline (2-frame stride on horse scenes to catch any biomechanical anomaly!)
        const stride = ${sc.hasHorses ? 2 : 12};
        for (let f = 0; f <= ${sc.durationFrames}; f += stride) {
          session.seek(f);
        }
        const anom = window.rigmoAnomalyLog?.summary ? window.rigmoAnomalyLog.summary() : { critical: 0, warn: 0, total: 0 };
        const qa = fm.evaluateActiveProject(anom.critical ?? 0);
        // Position at hero preview frame for visual screenshot inspection
        session.seek(${Math.min(sc.durationFrames - 12, previewFrames[i] ?? 120)});
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
        return { anom, qa };
      })()`);

      const pngName = `audit_ep1_sc0${i + 1}.png`;
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(ARTIFACT_DIR, pngName), Buffer.from(shot.data, 'base64'));

      const statusIcon = audit.qa.verdict === 'APPROVED' ? '✓' : '✗';
      if (audit.qa.verdict !== 'APPROVED') allApproved = false;
      console.log(
        `${statusIcon} [${sc.id}] Score: ${audit.qa.overallScore}/100 (${audit.qa.verdict}) | ASL=${audit.qa.metrics.averageShotLengthSec.toFixed(2)}s | Overlaps=${audit.qa.metrics.overlappingDialogueCount} | AxisFlips=${audit.qa.metrics.axisFlipCount} | MountCrit=${audit.anom.critical ?? 0} | PNG: ${pngName}`
      );
      if (audit.qa.findings.length > 0) {
        for (const f of audit.qa.findings) {
          console.log(`    [${f.severity}] ${f.code}: ${f.message}`);
        }
      }
    }

    if (!allApproved) {
      throw new Error('One or more Episode 1 scenes failed QA APPROVED gate!');
    }
    console.log('\n✓ ALL 6 EPISODE SCENES PASSED LIVE QA & BIOMECHANICAL AUDIT 100%!');
  }

  /* ═══════════════ RENDER MODE (1920x1080 @ 24fps H.264 MP4 + MASTERED WAV) ═══════════════ */
  if (doRender) {
    console.log('\n── RENDERING FULL EPISODE MASTER (1920×1080 @ 24 FPS + 48kHz -16 LUFS) ──');
    const rawWavPath = path.join(OUT_DIR, 'iron_ledger_s01e01_raw_48khz.wav');
    const masterWavPath = path.join(OUT_DIR, 'iron_ledger_s01e01_dead_mans_manifest_48khz.wav');
    const mp4Path = path.join(OUT_DIR, 'iron_ledger_s01e01_dead_mans_manifest_1080p.mp4');

    renderSoundtrackWav(meta.scenes, rawWavPath);

    // Master audio with EBU R128 / YouTube -16 LUFS loudnorm
    await new Promise((res, rej) => {
      const ffAud = spawn('ffmpeg', [
        '-y',
        '-i', rawWavPath,
        '-af', 'loudnorm=I=-16:TP=-1.0:LRA=11',
        '-ar', String(SAMPLE_RATE),
        '-c:a', 'pcm_s16le',
        masterWavPath,
      ], { stdio: 'inherit' });
      ffAud.on('close', (code) => (code === 0 ? res() : rej(new Error(`Audio loudnorm failed: ${code}`))));
    });
    try { fs.unlinkSync(rawWavPath); } catch {}
    console.log(`✓ Master Audio Normalized (-16 LUFS / -1 dBTP): ${masterWavPath}`);

    // Hide Studio chrome / maximize viewport canvas cleanly for pure 1920x1080 film capture!
    await evalJs(`(() => {
      // Maximize WebGL viewport canvas to full 1920x1080 cleanly while keeping subtitles visible
      const style = document.createElement('style');
      style.id = 'rigmo-clean-render-mode';
      style.textContent = \`
        header, aside, nav, footer, [class*="timeline"], [class*="inspector"], [class*="topbar"], [class*="statusbar"] { display: none !important; }
      \`;
      document.head.appendChild(style);
    })()`);

    const totalFrames = meta.scenes.reduce((a, s) => a + s.durationFrames, 0);
    const totalSec = totalFrames / FPS;
    const fadeOutStart = Math.max(1, totalSec - 1.2).toFixed(2);

    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-framerate', String(FPS),
        '-i', 'pipe:0',
        '-i', masterWavPath,
        '-vf', `eq=contrast=1.04:saturation=0.95,fade=t=in:st=0:d=0.6,fade=t=out:st=${fadeOutStart}:d=1.2`,
        '-c:v', 'libx264',
        '-preset', 'fast',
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

    // Note: keep viewport clean by using the exact fullscreen canvas crop via clip if UI chrome persists
    const canvasRect = await evalJs(`(() => {
      const c = document.querySelector('canvas');
      if (!c) return null;
      const r = c.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
    })()`);
    console.log(`  Canvas render bounds: ${JSON.stringify(canvasRect)} | Total frames: ${totalFrames} (${totalSec.toFixed(1)}s)`);

    let rendered = 0;
    for (const sc of meta.scenes) {
      console.log(`► Capturing ${sc.title} (${sc.durationFrames} frames @ ${FPS} FPS)...`);
      await evalJs(`(async () => {
        const { session } = window.rigmo;
        session.selectProject(${JSON.stringify(sc.id)});
        session.setViewMode('viewfinder', false);
        session.showOverlays = false;
        session.showPiP = false;
        session.pause();
        session.seek(0);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()`);

      for (let f = 0; f < sc.durationFrames; f++) {
        await evalJs(`(async () => {
          window.rigmo.session.seek(${f});
          await new Promise(r => requestAnimationFrame(r));
        })()`);
        const shot = await send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 92,
          ...(canvasRect && canvasRect.width >= 640
            ? { clip: { x: canvasRect.x, y: canvasRect.y, width: canvasRect.width, height: canvasRect.height, scale: 1 } }
            : {}),
        });
        const buf = Buffer.from(shot.data, 'base64');
        if (!ff.stdin.write(buf)) {
          await new Promise((r) => ff.stdin.once('drain', r));
        }
        rendered++;
        if (rendered % 240 === 0 || rendered === totalFrames) {
          console.log(`  Progress: ${rendered}/${totalFrames} frames (${((rendered / totalFrames) * 100).toFixed(1)}%)`);
        }
      }
    }

    ff.stdin.end();
    await new Promise((res, rej) => {
      ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`FFmpeg MP4 mux failed: ${code}`))));
    });
    const st = fs.statSync(mp4Path);
    console.log(`\n✓ EPISODE 1 MASTER MP4 RENDERED (${(st.size / 1048576).toFixed(2)} MB): ${mp4Path}`);
  }
} finally {
  try { ws?.close(); } catch {}
  try { chromeProc.kill(); } catch {}
  try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {}
}
