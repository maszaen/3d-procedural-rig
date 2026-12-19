// Reproduksi ragdoll: langkah final.mjs (kereta f189 → Caleb f300 W+Shift, Ctrl, F9) lalu rekam di ujung take + E, dengan perangkap enterRagdoll.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/diag2_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const ctrl = async (t) => { await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(t); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); };
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});
    const A=T.E.actions;window.__rag=[];
    for (const fn of ['enterRagdoll','applyImpact','applyCrush','triggerRagdoll']) { const o=A[fn]; if(!o) continue; A[fn]=function(...a){ window.__rag.push({fn,f:T.r3(T.S.exactFrame),loco:[T.r3(T.E.loco.x),T.r3(T.E.loco.z)],gY:T.r3(T.E.view.baseWP.groundY),args:JSON.stringify(a.map(x=>x&&typeof x==='object'&&'x' in x?[T.r3(x.x),T.r3(x.y),T.r3(x.z)]:x)).slice(0,200),stack:new Error().stack.split('\\n').slice(2,9).map(s=>s.trim().replace(/https?:[^ )]*\\/src\\//,'src/').replace(/\\?t=\\d+/,'')).join(' | ')}); return o.apply(A,a); }; }
    return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(189,8);return 1`);
  await startViaPicker(c, 'Kereta No. 27');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down'); await T(`return await T.waitFrame(189+96)`); await c.key('w', 'up'); await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await T(`await T.seek(300,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  for (let i = 0; i < 3; i++) { await c.key('Shift', 'down'); await sleep(120); await c.key('Shift', 'up'); await sleep(200); }
  await T(`return await T.waitFrame(300+84)`); await c.key('w', 'up'); await ctrl(200);
  await T(`return await T.waitFrame(300+110)`); await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  const end = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  await T(`await T.seek(${end + 10},8);return 1`);
  put('before', await T(`return {end:${end},c:T.pose('caleb'),h:T.horse('midnight'),train:T.trainNow(),rag:window.__rag.length}`));
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  put('rec0', await T(`return {m:T.E.mountCtrl.state,moving:T.E.terrain.moving.length,loco:[T.r3(T.E.loco.x),T.r3(T.E.loco.z)],rag:window.__rag.length}`));
  await c.key('e');
  const seq = [];
  for (let i = 0; i < 50; i++) {
    await T(`await T.raf(2);return 1`);
    const s = await T(`const wp=T.E.view.baseWP;return {f:T.r3(T.S.exactFrame),m:T.E.mountCtrl.state,act:T.E.actions.state,loco:[T.r3(T.E.loco.x),T.r3(T.E.loco.z)],gY:T.r3(wp.groundY),pel:T.r3(wp.pelvis.y),rag:window.__rag.length}`);
    seq.push(s);
    if (s.act === 'ragdoll') { await c.shot(out + '/d2_ragdoll.jpg'); break; }
    if (seq.filter((x) => x.m === 'unmounted').length > 15) break;
  }
  put('seq', seq.slice(-14));
  put('rag', await T(`return window.__rag`));
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
