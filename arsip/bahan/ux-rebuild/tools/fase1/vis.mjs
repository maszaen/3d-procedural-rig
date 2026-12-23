// Inspeksi visual dekat: rekam Caleb f300 (rem di akhir) → kamera fokus aktor di frame blend & akhir take.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/vis_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const ctrl = async (t) => { await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(t); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); };
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});await T.seek(300,8);return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(300+50)`);
  await c.key('w', 'up');
  await ctrl(200);
  await T(`return await T.waitFrame(300+90)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  const end = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  put('take', await T(`return {res:T.S.sceneRecResult?.text,caleb:T.takes('caleb')}`));
  for (const f of [298, 300, 301, 302, 303, 304, 305, 306, 308, 310, end - 1, end, end + 1, end + 20]) {
    await T(`await T.seek(${f},6);T.G.focusAnimActor('caleb');await T.raf(8);return 1`);
    await c.shot(`${out}/v2_19_focus_f${f}.jpg`);
  }
  put('issues', await T(`return await T.issues('caleb',296,${end + 24})`));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
