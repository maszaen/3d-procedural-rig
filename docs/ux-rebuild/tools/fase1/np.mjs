// Proyek baru sesudah fix pose basi: pilih Caleb di S01 dulu (pose akhir tersimpan), lalu proyek baru → rekam jalan kaki.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/np_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const d = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z, (a.y ?? 0) - (b.y ?? 0)) * 1000) / 10;
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:3,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});await T.seek(300,8);T.S.selectAnimActor('caleb');await T.raf(6);T.S.selectAnimActor(null);return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};return 1`);
  put('s01_caleb_f300', await T(`return T.pose('caleb')`));
  put('newproj', await T(`T.S.createProject('Uji Rekam');T.S.setStudioMode('animate');await T.raf(20);return {p:T.S.project.id,actors:T.S.project.aiStage.actors.map(a=>a.id),horses:(T.S.project.aiStage.horses??[]).length,subs:T.S.sceneRecSubjects().map(s=>s.kind+':'+s.name)}`));
  await sleep(3000);
  await T(`await T.seek(24,8);return 1`);
  await c.shot(out + '/v2_15_newproj_before.jpg');
  const np0 = await T(`return T.pose('caleb')`);
  const slot0 = await T(`const wp=T.G.slots.get('caleb').view.baseWP;return {x:T.r3(wp.pelvis.x),y:T.r3(wp.pelvis.y),z:T.r3(wp.pelvis.z)}`);
  put('np_before', { pose: np0, slotBase: slot0, finalsStale: await T(`return !!T.G.animEditor.finalPose('caleb')`) });
  put('np_start', await startViaPicker(c, 'Caleb Hale'));
  await T(`return await T.waitPhase('countdown',60000)`);
  const pos = await T(`const wp=T.E.view.baseWP;return {x:T.r3(wp.pelvis.x),y:T.r3(wp.pelvis.y),z:T.r3(wp.pelvis.z)}`);
  put('np_possess_delta_cm', d(np0, pos));
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(24+30)`);
  await c.key('Shift', 'down');
  await T(`return await T.waitFrame(24+60)`);
  const spd = await T(`return T.r3(T.E.loco.speed??0)`);
  await c.key('Shift', 'up');
  await c.shot(out + '/v2_16_newproj_rec.jpg');
  put('np_prompt', await c.ev(`[...document.querySelectorAll('span')].map(s=>s.innerText).find(t=>/Jalan kaki/.test(t))||null`));
  await T(`return await T.waitFrame(24+84)`);
  await c.key('w', 'up');
  await T(`return await T.waitFrame(24+108)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  await c.shot(out + '/v2_17_newproj_after.jpg');
  const npt = await T(`return {res:T.S.sceneRecResult?.text,takes:T.takes('caleb')}`);
  const npEnd = Math.max(...npt.takes.map((t) => t.end));
  const fr = [23, 24, 25, 26, 28, 30, 32, 34, npEnd - 1, npEnd, npEnd + 1, npEnd + 20];
  const ps = {};
  for (const f of fr) ps[f] = await T(`await T.seek(${f},6);return T.pose('caleb')`);
  const steps = {};
  for (let i = 1; i < fr.length; i++) steps[`${fr[i - 1]}->${fr[i]}`] = d(ps[fr[i - 1]], ps[fr[i]]);
  put('np_result', { ...npt, sprintSpeed: spd, f24_vs_before_cm: d(np0, ps[24]), steps_cm: steps, issues: await T(`return await T.issues('caleb',20,${npEnd + 10})`) });
  for (const f of [24, 28, 32, 60, npEnd + 20]) { await T(`await T.seek(${f},10);return 1`); await c.shot(`${out}/v2_18_np_play_f${f}.jpg`); }
  // Spasi lompat (proyek baru, tanah datar) — rekam lalu batal
  await T(`await T.seek(${npEnd + 30},8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key(' ', 'down'); await sleep(150); await c.key(' ', 'up');
  let jump = [];
  for (let i = 0; i < 10; i++) { await T(`await T.raf(2);return 1`); jump.push(await T(`return T.E.actions.state`)); }
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
  put('np_space', jump);
  put('logs', c.st.logs.slice(0, 30));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
