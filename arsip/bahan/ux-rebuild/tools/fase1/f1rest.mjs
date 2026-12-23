// Fase 1 sisa: suara selama rekam (RMS master) + klik lantai saat rekam (proyek baru).
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/f1rest_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});
    if(T.S.muted)T.S.toggleMute();return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  // RMS keluaran master selama ~2 detik dinding
  const rms = (label) => T(`const A=T.G.cinemaAudio;const ctx=A.ctx;if(!ctx)return {label:${JSON.stringify(label)},ctx:null};
    if(!window.__an){window.__an=ctx.createAnalyser();window.__an.fftSize=2048;A.masterGain.connect(window.__an);}
    const buf=new Float32Array(2048);let peak=0,sum=0,n=0;const t0=performance.now();
    while(performance.now()-t0<2500){window.__an.getFloatTimeDomainData(buf);for(const v of buf){sum+=v*v;n++;peak=Math.max(peak,Math.abs(v))}await T.raf(1)}
    return {label:${JSON.stringify(label)},state:ctx.state,rms:+Math.sqrt(sum/n).toFixed(5),peak:+peak.toFixed(4),playing:T.S.playing,muted:T.S.muted}`);
  await T(`await T.seek(300,8);return 1`);
  put('audio_paused_before', await rms('diam (pause)'));
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  put('audio_recording', await rms('selama rekam'));
  await c.key('w', 'up');
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
  put('audio_paused_after', await rms('sesudah batal'));
  // klik lantai di proyek baru (jalan kaki)
  put('np', await T(`T.S.createProject('Uji Klik');T.S.setStudioMode('animate');await T.raf(20);return {p:T.S.project.id,click:T.E.settings.clickFloorMode}`));
  await sleep(2000);
  await T(`await T.seek(24,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await sleep(500);
  const vp = await c.ev(`(()=>{const b=window.rigmo.engine.renderer.domElement.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})()`);
  const a = await T(`return {x:T.r3(T.E.loco.x),z:T.r3(T.E.loco.z)}`);
  const cx = vp[0] + vp[2] * 0.62, cy = vp[1] + vp[3] * 0.78;
  await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy });
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 });
  const tgt = await T(`await T.raf(2);const l=T.E.loco;return {target:l.target?{x:T.r3(l.target.x),z:T.r3(l.target.z)}:(l.moveTarget?{x:T.r3(l.moveTarget.x),z:T.r3(l.moveTarget.z)}:null),speed:T.r3(l.speed??0)}`);
  await T(`return await T.waitFrame(24+60)`);
  const b = await T(`return {x:T.r3(T.E.loco.x),z:T.r3(T.E.loco.z),speed:T.r3(T.E.loco.speed??0)}`);
  await c.shot(out + '/f1_click_floor.jpg');
  put('click_floor', { before: a, cmd: tgt, after: b, moved_m: Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 100) / 100 });
  // klik kanan → minta kunci mouse (bukan klik lantai)
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'right', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'right', clickCount: 1 });
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('np_take', await T(`return {res:T.S.sceneRecResult?.text,takes:T.takes('caleb')}`));
  put('logs', c.st.logs.slice(0, 10));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
