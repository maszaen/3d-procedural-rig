// Diagnosa ragdoll sesudah turun kuda saat rekam: rekam Caleb f300 (rem sampai diam) → selesai → rekam lagi di ujung take → E → tangkap pemicu enterRagdoll.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/diag_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const ctrl = async (t) => { await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(t); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); };
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.raf(10);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});
    const A=T.E.actions;const orig=A.enterRagdoll.bind(A);window.__rag=[];A.enterRagdoll=function(imp,hp,fatal){window.__rag.push({f:T.r3(T.S.exactFrame),imp:[T.r3(imp.x),T.r3(imp.y),T.r3(imp.z)],stack:new Error().stack.split('\\n').slice(1,7).map(s=>s.trim().replace(/https?:[^ )]*\\/src\\//,'src/').replace(/\\?t=\\d+/,'')).join(' | ')});return orig(imp,hp,fatal)};return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(300,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await ctrl(200);
  await T(`return await T.waitFrame(300+60)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  const end = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  await T(`await T.seek(${end + 10},8);return 1`);
  put('before', await T(`return {c:T.pose('caleb'),h:T.horse('midnight'),train:T.trainNow(),wtrain:T.E.world.train?{x:T.r3(T.E.world.train.frames[0].x??0),s:T.r3(T.E.world.train.service.s)}:null}`));
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  put('rec0', await T(`return {m:T.E.mountCtrl.state,moving:T.E.terrain.moving.length,hs:T.r3(T.E.horseLoco.speed),loco:[T.r3(T.E.loco.x),T.r3(T.E.loco.z)]}`));
  await c.key('e');
  const seq = [];
  for (let i = 0; i < 40; i++) {
    await T(`await T.raf(2);return 1`);
    const s = await T(`const wp=T.E.view.baseWP;return {f:T.r3(T.S.exactFrame),m:T.E.mountCtrl.state,act:T.E.actions.state,loco:[T.r3(T.E.loco.x),T.r3(T.E.loco.z)],gY:T.r3(wp.groundY),pel:T.r3(wp.pelvis.y),horse:[T.r3(T.E.horseLoco.x),T.r3(T.E.horseLoco.z)],rag:window.__rag.length}`);
    seq.push(s);
    if (s.act === 'ragdoll' && i > 2) { await c.shot(out + '/d01_ragdoll.jpg'); break; }
    if (s.m === 'unmounted' && seq.filter((x) => x.m === 'unmounted').length > 12) break;
  }
  put('seq', seq);
  put('rag', await T(`return window.__rag`));
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
