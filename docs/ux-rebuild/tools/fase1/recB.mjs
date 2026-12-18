// Uji B: follow/E/Shift saat rekam, kereta sesudah rekaman (lanjut kecepatan), slider kereta, bake vs sebelum bake, diff undo.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/recB_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();await T.raf(10);
    T.S.setSceneRecOpts({countdownSec:3,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});
    window.__diff=(a,b,p='',o=[])=>{if(o.length>12)return o;if(typeof a!==typeof b||a===null||b===null||typeof a!=='object'){if(JSON.stringify(a)!==JSON.stringify(b))o.push(p+': '+JSON.stringify(a)?.slice(0,80)+' → '+JSON.stringify(b)?.slice(0,80));return o}
      const ks=new Set([...Object.keys(a),...Object.keys(b)]);for(const k of ks)window.__diff(a[k],b[k],p+'.'+k,o);return o};return 1`);
  const fps = await T(`return await T.fps(4000)`);
  const ts = Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)));
  await T(`T.E.settings.timeScale=${ts};return 1`);
  put('fps_timeScale', { fps, ts });

  // 0. anomali bawaan film set f290–f299 (tanpa rekaman, Caleb dipilih → cek live)
  put('preexisting_issues_290_299', await T(`T.S.selectAnimActor('caleb');await T.raf(4);const r=await T.issues('caleb',290,299);T.S.selectAnimActor(null);return r`));

  // 1. Kereta f189: W 4 dtk, F9 → sesudah rekaman kereta meluncur (bukan berhenti)
  await T(`await T.seek(189,8);return 1`);
  put('start_train', await startViaPicker(c, 'Kereta No. 27'));
  await T(`return await T.waitPhase('recording',60000)`);
  put('train_follow', await T(`return {camFollow:T.E.cam.follow,setFollow:T.E.settings.follow,view:T.S.viewMode}`));
  await c.key('w', 'down');
  await T(`return await T.waitFrame(189+40)`);
  await c.shot(out + '/b01_rec_train_hud.jpg');
  await T(`return await T.waitFrame(189+96)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  const keys = await T(`return T.trainKeys()`);
  put('train_keys', { n: keys.length, first: keys[0], last: keys.at(-1), hold: await T(`return T.S.animTrack('__train')?.keyHold`) });
  const tr = {};
  for (const f of [100, 188, 189, keys.at(-1).f - 1, keys.at(-1).f, keys.at(-1).f + 1, keys.at(-1).f + 24, 400]) tr[f] = await T(`await T.seek(${f},8);return {shown:T.trainNow(),slider:T.r3(T.S.animValues('__train')['train.s'])}`);
  put('train_after_rec', tr);

  // 2. Caleb f300 naik Midnight: follow aktif, W+Shift → kuda tetap/naik kecepatan
  await T(`await T.seek(300,8);return 1`);
  put('start_caleb', await startViaPicker(c, 'Caleb Hale'));
  await T(`return await T.waitPhase('countdown',60000)`);
  put('caleb_countdown', await T(`return {camFollow:T.E.cam.follow,view:T.S.viewMode,hs:T.r3(T.E.horseLoco.speed),mounted:T.E.mountCtrl.state}`));
  await T(`return await T.waitPhase('recording',30000)`);
  await c.key('w', 'down');
  for (let i = 0; i < 4; i++) { await c.key('Shift', 'down'); await sleep(120); await c.key('Shift', 'up'); await sleep(200); }
  await c.key('Shift', 'down');
  const sp = [];
  for (const f of [312, 330, 360, 390]) sp.push(await T(`await T.waitFrame(${f});return {f:T.r3(T.S.exactFrame),hs:T.r3(T.E.horseLoco.speed),camFollow:T.E.cam.follow,mounted:T.E.mountCtrl.state}`));
  await c.shot(out + '/b02_rec_caleb_gallop.jpg');
  await c.key('Shift', 'up');
  await c.key('w', 'up');
  put('caleb_speeds', sp);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  const ct = await T(`return {res:T.S.sceneRecResult?.text,caleb:T.takes('caleb'),midnight:T.takes('midnight')}`);
  put('caleb_takes', ct);
  const end = Math.max(...ct.caleb.map((t) => t.end));
  const fr = [299, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311, end - 1, end, end + 1, end + 20];
  const pre = {};
  for (const f of fr) pre[f] = await T(`await T.seek(${f},6);return {c:T.pose('caleb'),h:T.horse('midnight')}`);
  const d = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z, (a.y ?? 0) - (b.y ?? 0)) * 1000) / 10;
  const steps = {};
  for (let i = 1; i < fr.length; i++) steps[`${fr[i - 1]}->${fr[i]}`] = { c: d(pre[fr[i - 1]].c, pre[fr[i]].c), h: d(pre[fr[i - 1]].h, pre[fr[i]].h) };
  put('caleb_steps', steps);
  put('caleb_issues_299_312', await T(`return await T.issues('caleb',299,312)`));
  put('caleb_issues_take', await T(`return await T.issues('caleb',300,${end + 24})`));
  for (const f of [300, 302, 304, 306, 310, end + 20]) { await T(`await T.seek(${f},10);return 1`); await c.shot(`${out}/b03_play_f${f}.jpg`); }

  // 3. E turun kuda saat kuda diam (sesudah take: tahan pose) → rekam lalu batal
  const b0 = await T(`return T.projJSON()`);
  await T(`await T.seek(${end + 10},8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  const e0 = await T(`return {m:T.E.mountCtrl.state,hs:T.r3(T.E.horseLoco.speed),camFollow:T.E.cam.follow}`);
  await c.key('e');
  await T(`return await T.waitFrame(${end + 10}+60)`);
  const e1 = await T(`return {m:T.E.mountCtrl.state}`);
  // Spasi lompat sesudah turun
  await c.key(' ', 'down'); await sleep(150); await c.key(' ', 'up');
  await sleep(400);
  const e2 = await T(`return {act:T.E.actions.state}`);
  await c.shot(out + '/b04_rec_dismount.jpg');
  await c.key('Backspace');
  await T(`return await T.waitPhase(null,20000)`);
  put('e_dismount_space', { before: e0, afterE: e1, afterSpace: e2, unchanged: (await T(`return T.projJSON()`)) === b0 });

  // 4. Undo punch-in: diff rinci
  const beforePunch = await T(`return T.projJSON()`);
  await T(`window.__before=JSON.parse(JSON.stringify(T.S.project));await T.seek(343,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(343+36)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(500);
  put('punch_takes', await T(`return T.takes('caleb')`));
  await c.ctrlZ();
  await sleep(1500);
  put('undo', { same: (await T(`return T.projJSON()`)) === beforePunch, diff: await T(`return window.__diff(window.__before, JSON.parse(JSON.stringify(T.S.project)))`), caleb: await T(`return T.takes('caleb')`) });

  // 5. Bake take Caleb: pose sesudah bake = sebelum bake (blend ikut di-bake)
  const tk = await T(`return T.takes('caleb')[0]?.id`);
  put('bake', await T(`const n=T.S.bakeTake('caleb','${tk}');await T.raf(4);const tr=T.S.animTrack('caleb');return {made:n,takes:T.takes('caleb'),pk:tr.poseKeys.length,weighted:tr.poseKeys.filter(k=>k.w!==undefined).map(k=>k.f+':'+k.w),hold:tr.poseKeys.at(-1).h??null,midTakes:T.takes('midnight').length,midPk:T.S.animTrack('midnight')?.poseKeys?.length}`));
  const post = {};
  const dd = {};
  for (const f of fr) {
    post[f] = await T(`await T.seek(${f},6);return {c:T.pose('caleb'),h:T.horse('midnight')}`);
    dd[f] = { c: d(pre[f].c, post[f].c), h: d(pre[f].h, post[f].h) };
  }
  put('bake_vs_take_cm', dd);
  put('bake_issues', await T(`return await T.issues('caleb',299,${end + 24})`));
  put('logs', c.st.logs.slice(0, 30));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
