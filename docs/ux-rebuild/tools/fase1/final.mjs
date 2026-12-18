// Uji FINAL Fase 1 (sesudah perbaikan F1-02..): Last Bloom S01 + proyek baru. Semua tulis dev server diblokir.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/final_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const ctrl = async (t) => { await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(t); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); };
const d = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z, (a.y ?? 0) - (b.y ?? 0)) * 1000) / 10;
try {
  put('load', await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.raf(10);
    localStorage.removeItem('rigmo.max.sceneRec.v1');return {p:T.S.project.id,dur:T.S.project.duration,opts:T.S.sceneRecOpts,subs:T.S.sceneRecSubjects().map(s=>s.kind+':'+s.name)}`));
  const fps = await T(`return await T.fps(4000)`);
  const ts = Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)));
  await T(`T.E.settings.timeScale=${ts};return 1`);
  put('fps_timeScale', { fps, ts });

  /* 1.1–1.3 UI */
  put('ui_buttons', await T(`return {rekam:T.uiText('[data-scene-rec="main"]'),autokey:[...document.querySelectorAll('button')].filter(b=>/Auto-key/.test(b.innerText)).length,rekamCount:[...document.querySelectorAll('button')].filter(b=>b.innerText.trim()==='Rekam').length}`));
  await T(`await T.seek(189,8);return 1`);
  await c.ev(`document.querySelector('[data-scene-rec="options"]').click()`);
  await sleep(800);
  await c.shot(out + '/v2_01_options.jpg');
  put('opt_click_3dtk', await c.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='3 dtk');if(!b)return null;b.click();return 'ok'})()`));
  await sleep(300);
  put('opts_saved', await T(`return {o:T.S.sceneRecOpts,ls:JSON.parse(localStorage.getItem('rigmo.max.sceneRec.v1')||'null')}`));
  await c.ev(`document.querySelector('[data-scene-rec="options"]').click()`);
  await sleep(300);
  await c.ev(`document.querySelector('[data-scene-rec="main"]').click()`);
  await sleep(800);
  await c.shot(out + '/v2_02_picker.jpg');
  put('picker_default', await T(`return T.S.sceneRecPick`));
  await c.ev(`document.querySelector('[data-scene-rec="main"]').click()`);
  await sleep(300);

  /* KERETA f189 */
  const orig = {};
  for (const f of [0, 100, 188, 189]) orig[f] = await T(`await T.seek(${f},8);return T.trainNow()`);
  put('train_orig', orig);
  await T(`await T.seek(189,8);return 1`);
  put('train_start', await startViaPicker(c, 'Kereta No. 27'));
  await T(`return await T.waitPhase('countdown',60000)`);
  const cd0 = await T(`return {f:T.S.exactFrame,train:T.trainNow(),caleb:T.pose('caleb'),count:T.uiText('[data-scene-rec-count]')}`);
  await sleep(1500);
  await c.shot(out + '/v2_03_countdown_train.jpg');
  const cd1 = await T(`return {f:T.S.exactFrame,train:T.trainNow(),caleb:T.pose('caleb'),count:T.uiText('[data-scene-rec-count]'),eng:T.eng(),camFollow:T.E.cam.follow}`);
  put('train_countdown_frozen', { cd0, cd1, frozen: cd0.f === cd1.f && cd0.train.s === cd1.train.s && d(cd0.caleb, cd1.caleb) === 0 });
  await T(`return await T.waitPhase('recording',30000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(189+48)`);
  await c.shot(out + '/v2_04_rec_train.jpg');
  put('train_rec_mid', await T(`return {rec:T.rec(),manual:{...T.E.world.train.manual},hud:T.uiText('[data-scene-rec-hud]'),hudRect:T.rect('[data-scene-rec-hud]'),playing:T.S.playing}`));
  await T(`return await T.waitFrame(189+96)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(800);
  await c.shot(out + '/v2_05_train_done.jpg');
  const keys = await T(`return T.trainKeys()`);
  put('train_result', await T(`return {res:T.S.sceneRecResult?.text,n:T.trainKeys().length,first:T.trainKeys()[0],last:T.trainKeys().at(-1),hold:T.S.animTrack('__train')?.keyHold,eng:T.eng(),frame:T.S.exactFrame}`));
  const after = {};
  for (const f of [0, 100, 188, 189, keys.at(-1).f, keys.at(-1).f + 1, keys.at(-1).f + 48]) after[f] = await T(`await T.seek(${f},8);return {...T.trainNow(),slider:T.r3(T.S.animValues('__train')['train.s'])}`);
  put('train_after', after);
  put('train_orig_intact_m', { f0: Math.abs(after[0].s - orig[0].s), f100: Math.abs(after[100].s - orig[100].s), f188: Math.abs(after[188].s - orig[188].s), f189: Math.abs(after[189].s - orig[189].s) });

  /* CALEB f300 di sanggurdi Midnight (berlapis: kereta hasil rekam ikut main) */
  await T(`await T.seek(300,8);return 1`);
  put('caleb_pre', await T(`return {c:T.pose('caleb'),h:T.horse('midnight'),meta:T.G.sceneRecMeta({kind:'actor',id:'caleb',name:'Caleb Hale'})}`));
  put('caleb_start', await startViaPicker(c, 'Caleb Hale'));
  await T(`return await T.waitPhase('countdown',60000)`);
  await sleep(1200);
  await c.shot(out + '/v2_06_countdown_caleb.jpg');
  put('caleb_possessed', await T(`const wp=T.E.view.baseWP;return {rec:T.rec(),mounted:T.E.mountCtrl.state,camFollow:T.E.cam.follow,look:T.E.playerLookId,coat:T.E.getHorseCoat(),hs:T.r3(T.E.horseLoco.speed),player:{x:T.r3(wp.pelvis.x),z:T.r3(wp.pelvis.z)},hl:{x:T.r3(T.E.horseLoco.x),z:T.r3(T.E.horseLoco.z)}}`));
  await T(`return await T.waitPhase('recording',30000)`);
  await c.key('w', 'down');
  for (let i = 0; i < 3; i++) { await c.key('Shift', 'down'); await sleep(120); await c.key('Shift', 'up'); await sleep(200); }
  await T(`return await T.waitFrame(300+48)`);
  await c.shot(out + '/v2_07_rec_caleb.jpg');
  put('caleb_rec_mid', await T(`return {rec:T.rec(),hud:T.uiText('[data-scene-rec-hud]'),hs:T.r3(T.E.horseLoco.speed),train:T.trainNow(),trainKeyed:T.train.trainFilm.keyed?.(0)??null}`));
  await T(`return await T.waitFrame(300+84)`);
  await c.key('w', 'up');
  await ctrl(200);
  await T(`return await T.waitFrame(300+110)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  await c.shot(out + '/v2_08_caleb_done.jpg');
  const ct = await T(`return {res:T.S.sceneRecResult?.text,caleb:T.takes('caleb'),midnight:T.takes('midnight')}`);
  put('caleb_takes', ct);
  const end = Math.max(...ct.caleb.map((t) => t.end));
  const fr = [299, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, end - 1, end, end + 1, end + 20];
  const pre = {};
  for (const f of fr) pre[f] = await T(`await T.seek(${f},6);return {c:T.pose('caleb'),h:T.horse('midnight')}`);
  const steps = {};
  for (let i = 1; i < fr.length; i++) steps[`${fr[i - 1]}->${fr[i]}`] = { c: d(pre[fr[i - 1]].c, pre[fr[i]].c), h: d(pre[fr[i - 1]].h, pre[fr[i]].h) };
  put('caleb_steps_cm', steps);
  put('caleb_issues_299_310', await T(`return await T.issues('caleb',299,310)`));
  put('caleb_issues_take', await T(`return await T.issues('caleb',300,${end + 24})`));
  for (const f of [300, 302, 304, 306, 310, end + 20]) { await T(`await T.seek(${f},10);return 1`); await c.shot(`${out}/v2_09_play_f${f}.jpg`); }

  /* PUNCH-IN f343 + UNDO */
  const beforePunch = await T(`return T.projJSON()`);
  await T(`await T.seek(343,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(343+36)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('punch_takes', await T(`return {res:T.S.sceneRecResult?.text,caleb:T.takes('caleb'),midnight:T.takes('midnight')}`));
  await T(`await T.seek(339,8);return 1`);
  await c.shot(out + '/v2_10_punchin_timeline.jpg');
  put('punch_issues', await T(`return await T.issues('caleb',335,395)`));
  await c.ctrlZ();
  await sleep(1500);
  put('undo_punch', { identical: (await T(`return T.projJSON()`)) === beforePunch, caleb: await T(`return T.takes('caleb')`) });

  /* BATAL */
  const b2 = await T(`return T.projJSON()`);
  const wc2 = await T(`return JSON.stringify(T.S.project.cinematography)`);
  await T(`await T.seek(330,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(330+20)`);
  await c.key('w', 'up');
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  await c.shot(out + '/v2_11_cancel.jpg');
  put('cancel', { anim_unchanged: (await T(`return T.projJSON()`)) === b2, cine_unchanged: (await T(`return JSON.stringify(T.S.project.cinematography)`)) === wc2, res: await T(`return T.S.sceneRecResult?.text`), eng: await T(`return T.eng()`), frame: await T(`return T.S.exactFrame`) });

  /* BAKE take Caleb: pose sama persis sebelum/sesudah bake (blend ikut) */
  const tk = await T(`return T.takes('caleb').find(t=>t.f0===300)?.id`);
  put('bake', await T(`const n=T.S.bakeTake('caleb','${tk}');await T.raf(4);const tr=T.S.animTrack('caleb');return {made:n,takes:T.takes('caleb'),pk:tr.poseKeys.length,weighted:tr.poseKeys.filter(k=>k.w!==undefined).map(k=>k.f+':'+k.w),hold:tr.poseKeys.at(-1).h??null,midTakes:T.takes('midnight').length,midPk:T.S.animTrack('midnight')?.poseKeys?.length}`));
  const dd = {};
  let worst = 0;
  for (const f of fr) {
    const p = await T(`await T.seek(${f},6);return {c:T.pose('caleb'),h:T.horse('midnight')}`);
    dd[f] = { c: d(pre[f].c, p.c), h: d(pre[f].h, p.h) };
    worst = Math.max(worst, dd[f].c, dd[f].h);
  }
  put('bake_vs_take_cm', { worst, dd });
  put('bake_issues', await T(`return await T.issues('caleb',299,${end + 24})`));
  await c.ctrlZ();
  await sleep(1200);
  put('bake_undo', await T(`return {takes:T.takes('caleb').length,pk:T.S.animTrack('caleb')?.poseKeys?.length??0}`));

  /* E turun kuda saat rekam (rem Ctrl dulu) → selesai → take berisi turun */
  await T(`await T.seek(${end + 10},8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  const m0 = await T(`return {m:T.E.mountCtrl.state,hs:T.r3(T.E.horseLoco.speed)}`);
  await c.key('e');
  let m1 = null;
  for (let i = 0; i < 40; i++) { await T(`await T.raf(3);return 1`); m1 = await T(`return {f:T.r3(T.S.exactFrame),m:T.E.mountCtrl.state,act:T.E.actions.state}`); if (m1.m === 'unmounted') break; }
  await T(`await T.raf(10);return 1`);
  await c.shot(out + '/v2_12_rec_dismounted.jpg');
  const hudOff = await T(`return T.uiText('[data-scene-rec-hud]')`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  put('dismount', { before: m0, after: m1, hudAfter: hudOff, res: await T(`return T.S.sceneRecResult?.text`) });

  /* Kamera shot + berhenti Akhir shot dari f600 */
  await T(`T.S.setSceneRecOpts({camera:'shot',autoStop:'shotEnd'});await T.seek(600,8);return 1`);
  put('shot_range_600', await T(`return T.S.getActiveShotRange()`));
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  put('autostop_cfg', await T(`return {rec:T.rec(),view:T.S.viewMode,camFollow:T.E.cam.follow}`));
  await c.key('w', 'down');
  await T(`return await T.waitFrame(640)`);
  await c.shot(out + '/v2_13_shotcam_rec.jpg');
  const stopped = await T(`return await T.waitPhase(null,600000)`);
  await c.key('w', 'up');
  await sleep(600);
  await c.shot(out + '/v2_14_autostop_done.jpg');
  put('autostop', { stopped, res: await T(`return T.S.sceneRecResult?.text`), view: await T(`return T.S.viewMode`), take600: await T(`return T.takes('caleb').filter(t=>t.f0===600)`) });
  await T(`T.S.setSceneRecOpts({camera:'follow',autoStop:'none'});return 1`);

  /* PROYEK BARU */
  put('newproj', await T(`T.S.createProject('Uji Rekam');T.S.setStudioMode('animate');await T.raf(20);return {p:T.S.project.id,actors:T.S.project.aiStage.actors.map(a=>a.id),horses:(T.S.project.aiStage.horses??[]).length,subs:T.S.sceneRecSubjects().map(s=>s.kind+':'+s.name),train:T.S.trainAvailable}`));
  await sleep(3000);
  await T(`await T.seek(24,8);return 1`);
  await c.shot(out + '/v2_15_newproj_before.jpg');
  const np0 = await T(`return {c:T.pose('caleb')}`);
  put('np_start', await startViaPicker(c, 'Caleb Hale'));
  await T(`return await T.waitPhase('recording',60000)`);
  await sleep(1500);
  put('np_prompt', await c.ev(`[...document.querySelectorAll('span')].map(s=>s.innerText).find(t=>/Jalan kaki/.test(t))||null`));
  await c.key('w', 'down');
  await T(`return await T.waitFrame(24+30)`);
  await c.key('Shift', 'down');
  await T(`return await T.waitFrame(24+60)`);
  const spd = await T(`return T.r3(T.E.loco.speed??0)`);
  await c.key('Shift', 'up');
  await c.key(' ', 'down'); await sleep(150); await c.key(' ', 'up');
  let jump = null;
  for (let i = 0; i < 6; i++) { await T(`await T.raf(2);return 1`); const a = await T(`return T.E.actions.state`); if (a !== 'grounded') { jump = a; break; } }
  await c.shot(out + '/v2_16_newproj_rec.jpg');
  await T(`return await T.waitFrame(24+96)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  await c.shot(out + '/v2_17_newproj_after.jpg');
  const npt = await T(`return {res:T.S.sceneRecResult?.text,takes:T.takes('caleb')}`);
  const npEnd = Math.max(...npt.takes.map((t) => t.end));
  const np24 = await T(`await T.seek(24,8);return T.pose('caleb')`);
  put('np_result', { ...npt, sprintSpeed: spd, jumpState: jump, f24_vs_before_cm: d(np0.c, np24), issues: await T(`return await T.issues('caleb',20,${npEnd + 10})`) });
  put('logs', c.st.logs.slice(0, 30));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
