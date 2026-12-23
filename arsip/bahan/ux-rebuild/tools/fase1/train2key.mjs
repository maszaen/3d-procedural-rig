// Reproduksi: rekam kereta (W), hapus semua key tengah lewat deleteAnimKeys (jalur tombol Delete), sisakan 2 key,
// lalu ukur posisi & kecepatan kereta per frame.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/train2key_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.raf(10);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  const F0 = 189;
  await T(`await T.seek(${F0},8);return 1`);
  put('start', await startViaPicker(c, 'Kereta No. 27'));
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(${F0 + 96})`);
  await c.key('w', 'up');
  await T(`return await T.waitFrame(${F0 + 120})`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  const dump = `const tr=T.S.animTrack('__train');return {keys:(tr.ch['train.s']||[]).map(k=>[k.f,+k.v.toFixed(2),k.i??'',k.pin?1:0]),hold:tr.keyHold,layers:(tr.layers||[]).map(l=>({id:l.id,ch:Object.fromEntries(Object.entries(l.ch).map(([k,v])=>[k,v.length]))})),chKeys:Object.keys(tr.ch)}`;
  put('after_rec', await T(dump));
  // pilih semua key tengah (seperti seleksi kotak di dope sheet) lalu Delete
  await T(`T.S.selectAnimActor('__train');await T.raf(3);const ks=(T.S.animTrack('__train').ch['train.s']).map(k=>k.f);
    T.S.animSelKeys=ks.slice(1,-1).map(f=>({actorId:'__train',control:null,frame:f}));return T.S.deleteAnimKeys()`);
  put('after_delete', await T(dump));
  const keys = await T(`return T.S.animTrack('__train').ch['train.s'].map(k=>k.f)`);
  const a = keys[0], b = keys.at(-1);
  const samp = await T(`const out=[];for(let f=${a - 12};f<=${b + 72};f+=2){T.S.seek(f);await T.raf(3);const sh=T.train.trainFilm.shown;
      out.push([f,sh?+sh.s.toFixed(1):null,sh?+(sh.speed*3.6).toFixed(1):null,sh?sh.by??T.train.trainFilm.shownBy:null,+(T.S.animValues('__train')['train.s']??0).toFixed(1)])}return out`);
  put('samples_f_s_kmh_by_panel', samp);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
