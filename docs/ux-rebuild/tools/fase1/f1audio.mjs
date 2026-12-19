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
    if(A.voiceOut&&!window.__anV){A.voiceOut.connect(window.__an);window.__anV=1;}
    const buf=new Float32Array(2048);let peak=0,sum=0,n=0;const t0=performance.now();
    while(performance.now()-t0<2500){window.__an.getFloatTimeDomainData(buf);for(const v of buf){sum+=v*v;n++;peak=Math.max(peak,Math.abs(v))}await T.raf(1)}
    return {label:${JSON.stringify(label)},state:ctx.state,rms:+Math.sqrt(sum/n).toFixed(5),peak:+peak.toFixed(4),playing:T.S.playing,muted:T.S.muted,voiceTap:!!window.__anV,active:A.activeVoices?.size??null,bufs:[...(A.voiceBuffers?.entries()??[])].map(([u,b])=>u.split('/').pop()+':'+(typeof b==='string'?b:'ok')).slice(0,6),music:(T.S.project.aiStage.music??[]).map(m=>m.url+' f'+m.f0+'-'+m.f1).slice(0,3)}`);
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
  put('logs', c.st.logs.slice(0, 10));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
