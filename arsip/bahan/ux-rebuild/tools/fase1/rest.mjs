// Pelengkap: rekam ulang kereta (key di rentang diganti), E naik kuda proxy, klik lantai (proyek baru).
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/rest_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const ctrl = async (t) => { await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(t); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); };
const rec = async (name, f, body) => {
  await T(`await T.seek(${f},8);return 1`);
  await startViaPicker(c, name);
  await T(`return await T.waitPhase('recording',60000)`);
  await body();
  if (await T(`return !!T.S.sceneRec`)) { await c.key('F9'); await T(`return await T.waitPhase(null,20000)`); }
  await sleep(400);
  return T(`return T.S.sceneRecResult?.text`);
};
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  // 1. kereta: rekam f189 (gas), lalu rekam ulang f220 (rem) → key 220..akhir diganti, key <220 tetap
  put('train1', await rec('Kereta No. 27', 189, async () => { await c.key('w', 'down'); await T(`return await T.waitFrame(189+72)`); await c.key('w', 'up'); }));
  const k1 = await T(`return T.trainKeys()`);
  put('train2', await rec('Kereta No. 27', 220, async () => { await c.key('s', 'down'); await T(`return await T.waitFrame(220+48)`); await c.key('s', 'up'); }));
  const k2 = await T(`return T.trainKeys()`);
  put('train_rerecord', { k1, k2, keptBefore220: k1.filter((k) => k.f < 220).every((k) => k2.some((x) => x.f === k.f && x.v === k.v)), oldInRangeGone: k1.filter((k) => k.f >= 220 && k.f <= k2.at(-1).f).filter((k) => !k2.some((x) => x.f === k.f && x.v === k.v)).length });
  // 2. Caleb: rem → turun (E) → rekam lagi di sebelah kuda tanpa penunggang → E naik (kuda proxy)
  const t1 = await rec('Caleb Hale', 300, async () => { await ctrl(200); await T(`return await T.waitFrame(300+60)`); });
  const e1 = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  const t2 = await rec('Caleb Hale', e1 + 6, async () => {
    await c.key('e');
    for (let i = 0; i < 60; i++) { await T(`await T.raf(3);return 1`); if ((await T(`return T.E.mountCtrl.state`)) === 'unmounted') break; }
    await T(`await T.raf(6);return 1`);
  });
  const e2 = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  await T(`await T.seek(${e2 + 6},8);return 1`);
  put('before_mount', { meta: await T(`return T.G.sceneRecMeta({kind:'actor',id:'caleb',name:'Caleb Hale'})`), c: await T(`return T.pose('caleb')`), h: await T(`return T.horse('midnight')`) });
  const states = [];
  const t3 = await rec('Caleb Hale', e2 + 6, async () => {
    states.push(await T(`return {proxy:T.G.recHorseProxy,m:T.E.mountCtrl.state,horseVis:T.E.horseView.group.visible}`));
    await c.key('e');
    for (let i = 0; i < 80; i++) { await T(`await T.raf(3);return 1`); const s = await T(`return {f:T.r3(T.S.exactFrame),m:T.E.mountCtrl.state,horseId:T.S.sceneRec?.horseId??null}`); if (i % 4 === 0) states.push(s); if (s.m === 'mounted') { states.push(s); break; } }
    await c.shot(out + '/v2_21_rec_mount_proxy.jpg');
    put('hud_mounted', await T(`return T.uiText('[data-scene-rec-hud]')`));
  });
  put('mount_proxy', { t1, t2, t3, states, caleb: await T(`return T.takes('caleb').map(t=>t.f0+'-'+t.end+':'+(t.link?'link':''))`), midnight: await T(`return T.takes('midnight').map(t=>t.f0+'-'+t.end+':'+(t.link?'link':''))`) });
  // 3. klik lantai (proyek baru)
  put('np', await T(`T.S.createProject('Uji Klik');T.S.setStudioMode('animate');await T.raf(20);return {p:T.S.project.id,click:T.E.settings.clickFloorMode}`));
  await sleep(2000);
  const p0 = await T(`await T.seek(24,8);return T.pose('caleb')`);
  const t4 = await rec('Caleb Hale', 24, async () => {
    await sleep(500);
    const a = await T(`return {x:T.r3(T.E.loco.x),z:T.r3(T.E.loco.z)}`);
    await c.click(640, 560);
    await T(`await T.raf(40);return 1`);
    const b = await T(`return {x:T.r3(T.E.loco.x),z:T.r3(T.E.loco.z),speed:T.r3(T.E.loco.speed??0)}`);
    await c.shot(out + '/v2_22_rec_click_floor.jpg');
    put('click_floor', { a, b, moved_m: Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 100) / 100 });
  });
  put('np_take', { t4, p0 });
  put('logs', c.st.logs.slice(0, 20));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
