// Kereta: (A) data key beda putaran rute + hapus key tengah, (B) helper unwrap/fix, (C) tempomat saat rekam,
// (D) field kecepatan tetap, (E) DOF di luar shot & pandangan bebas.
import fs from 'node:fs';
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/trainfix_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const keysDump = `return (T.S.animTrack('__train')?.ch['train.s']||[]).map(k=>[k.f,+k.v.toFixed(1),k.i??''])`;
const speedSamples = (a, b, step) => T(`const o=[];for(let f=${a};f<=${b};f+=${step}){T.S.seek(f);await T.raf(3);const sh=T.train.trainFilm.shown;o.push([f,sh?+sh.s.toFixed(1):null,sh?+(sh.speed*3.6).toFixed(1):null])}return o`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.raf(10);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});T.S.setAnimAutoKey(true);return 1`);
  const L = await T(`const res=performance.getEntriesByType('resource').map(e=>e.name);const m=await import(res.find(n=>n.includes('/src/sim/railway.ts')));return m.ROUTE_LENGTH`);
  put('ROUTE_LENGTH', L);
  // (B) helper langsung
  put('B_helpers', await T(`const res=performance.getEntriesByType('resource').map(e=>e.name);const m=await import(res.find(n=>n.includes('/src/studio/anim/animRig.ts')));
    const uw=m.unwrapLaps([5900,5910,${L}*2+5920-${L}*2+0, 5,15,25].map((v,i)=>i<3?v:v),${L});
    const fx=m.fixTrainLaps([{f:100,v:5000},{f:110,v:5004},{f:111,v:5004.4+2*${L}},{f:200,v:5040+2*${L}}],${L},24);
    const legit=m.fixTrainLaps([{f:0,v:0},{f:24*600,v:5000}],${L},24);
    return {unwrap:uw.map(v=>+v.toFixed(1)),fix:fx&&fx.map(k=>[k.f,+k.v.toFixed(1)]),legitUntouched:legit===null}`));
  // (A) rekam kereta normal 4 dtk, lalu rusak: separuh key belakang digeser +2 putaran (seperti take Playtest / gabungan)
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  await T(`await T.seek(189,8);return 1`);
  put('A_start', await startViaPicker(c, 'Kereta No. 27'));
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(189+96)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('A_rec_keys', await T(keysDump));
  await T(`const tr=T.S.animTrack('__train');const k=tr.ch['train.s'];const h=Math.floor(k.length/2);
    tr.ch['train.s']=k.map((x,i)=>i>=h?{...x,v:x.v+2*${L}}:x);T.S.seek(200);await T.raf(10);return 1`);
  put('A_corrupt_then_autorepair', await T(keysDump));
  // korupsi lagi lalu hapus key tengah lewat deleteAnimKeys (tombol Delete) → tersisa 2 key berbeda putaran
  await T(`const tr=T.S.animTrack('__train');const k=tr.ch['train.s'];const h=Math.floor(k.length/2);
    tr.ch['train.s']=k.map((x,i)=>i>=h?{...x,v:x.v+2*${L}}:x);
    T.S.selectAnimActor('__train');T.S.animSelKeys=k.slice(1,-1).map(x=>({actorId:'__train',control:null,frame:x.f}));T.S.deleteAnimKeys();await T.raf(10);return 1`);
  put('A_two_keys_after_delete', await T(keysDump));
  const k2 = await T(`return T.S.animTrack('__train').ch['train.s'].map(k=>k.f)`);
  put('A_speed_two_keys', await speedSamples(k2[0], k2.at(-1) + 48, 12));
  // (D) field kecepatan tetap: ketik 50 km/h di segmen 2 key
  await c.ev(`document.querySelector('button[aria-label="Animasi"]')?.click()`);
  await T(`T.S.selectAnimActor('__train');await T.seek(${k2[0] + 10});return 1`);
  await sleep(500);
  const r = await T(`const e=document.querySelector('[data-train-leg] [data-bl-num]');if(!e)return null;const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]`);
  put('D_field_rect', r);
  if (r) {
    const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
    const mouse = (type, x, y) => c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
    await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
    await sleep(250);
    await c.send('Input.insertText', { text: '50' });
    await c.key('Enter');
    await sleep(300);
    put('D_keys_after_50kmh', await T(keysDump));
    put('D_speed_after_50kmh', await speedSamples(k2[0], k2.at(-1), 24));
    const pr = await T(`const a=document.querySelector('[data-train-offset]').getBoundingClientRect();const l=document.querySelector('[data-train-leg]').getBoundingClientRect();return [Math.round(a.x)-12,Math.round(a.y)-150,Math.round(a.width)+24,Math.round(l.bottom-a.y)+190]`);
    put('D_shot_rect', pr);
    const shot = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: pr[0], y: Math.max(0, pr[1]), width: pr[2], height: Math.min(pr[3], 1000 - Math.max(0, pr[1])), scale: 2 } });
    if (shot.result?.data) fs.writeFileSync(`${out}/01_panel_kecepatan.png`, Buffer.from(shot.result.data, 'base64'));
  }
  // (C) tempomat: rekam kereta lagi, W 2 dtk → C → lepas 3 dtk (harus konstan) → F9
  await T(`T.S.selectAnimActor(null);T.S.clearTrainKeys();await T.seek(400,8);return 1`);
  put('C_start', await startViaPicker(c, 'Kereta No. 27'));
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(400+48)`);
  await c.key('w', 'up');
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'c', code: 'KeyC', windowsVirtualKeyCode: 67, text: 'c' });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'c', code: 'KeyC', windowsVirtualKeyCode: 67 });
  await T(`await T.raf(4);return 1`);
  put('C_hud', await T(`return {cruise:T.E.world.train.cruise, hud:[...document.querySelectorAll('div')].map(d=>d.innerText).find(t=>t&&t.startsWith('Tempomat'))??null}`));
  await T(`return await T.waitFrame(400+48+72)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('C_keys', await T(keysDump));
  put('C_speed', await speedSamples(400, 400 + 48 + 72, 6));
  // (E) DOF: Rendered, celah tanpa shot (viewfinder) & pandangan bebas
  await T(`T.S.clearTrainKeys();const cs=[...T.S.cuts].sort((a,b)=>a.frame-b.frame);T.S.setCutEnd(cs[1].id,150,false);T.G.viewportShading='rendered';await T.raf(3);return 1`);
  const dof = async (f, mode) => T(`T.S.setViewMode('${mode}',false);await T.seek(${f},4);const r=T.G.resolveRenderCamera(0,1.6);return {f:${f},mode:'${mode}',aperture:r.dofAperture,motion:r.motionBlur}`);
  put('E_dof', [await dof(100, 'viewfinder'), await dof(200, 'viewfinder'), await dof(100, 'free'), await dof(200, 'free')]);
  await T(`T.G.viewportShading='material';return 1`);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
