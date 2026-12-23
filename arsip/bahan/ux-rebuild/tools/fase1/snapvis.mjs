// JOINT_SNAP saat mendarat (proyek baru): rekam lari + lompat, ukur gerak sendi relatif pelvis per frame + state aksi.
import { setup, results, startViaPicker, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/snap_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8});return 1`);
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};T.S.createProject('Uji Lompat');T.S.setStudioMode('animate');await T.raf(20);return 1`);
  await sleep(2000);
  await T(`await T.seek(24,8);return 1`);
  await startViaPicker(c, 'Caleb Hale');
  await T(`return await T.waitPhase('recording',60000)`);
  // log state aksi per frame film selama rekam
  await T(`window.__act=[];const tick=()=>{if(!T.S.sceneRec)return;window.__act.push([+T.S.exactFrame.toFixed(1),T.E.actions.state,T.E.actions.landingVariant??'']);requestAnimationFrame(tick)};requestAnimationFrame(tick);return 1`);
  await c.key('w', 'down');
  await T(`return await T.waitFrame(24+30)`);
  await c.key('Shift', 'down');
  await T(`return await T.waitFrame(24+60)`);
  await c.key('Shift', 'up');
  await c.key(' ', 'down'); await sleep(150); await c.key(' ', 'up');
  await T(`return await T.waitFrame(24+96)`);
  await c.key('w', 'up');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  const end = await T(`return Math.max(...T.takes('caleb').map(t=>t.end))`);
  put('act', await T(`return window.__act.filter((a,i,arr)=>i===0||a[1]!==arr[i-1][1]||a[2]!==arr[i-1][2])`));
  put('issues', await T(`return await T.issues('caleb',20,${end + 4})`));
  // gerak relatif pelvis per frame untuk tangan/lutut/pergelangan
  put('rel', await T(`const out={};let prev=null;for(let f=60;f<=${end};f++){T.S.seek(f);await T.raf(2);const wp=T.G.animEditor.finalPose('caleb')??T.G.slots.get('caleb').view.baseWP;
      const rel=(a)=>[a.x-wp.pelvis.x,a.y-wp.pelvis.y,a.z-wp.pelvis.z];const cur={hR:rel(wp.hand[1]),hL:rel(wp.hand[0]),kR:rel(wp.knee[1]),kL:rel(wp.knee[0]),pel:[wp.pelvis.x,wp.pelvis.y,wp.pelvis.z]};
      if(prev){const d=(k)=>Math.round(Math.hypot(cur[k][0]-prev[k][0],cur[k][1]-prev[k][1],cur[k][2]-prev[k][2])*1000)/10;out[f]={hR:d('hR'),hL:d('hL'),kR:d('kR'),kL:d('kL'),pelY:Math.round(cur.pel[1]*100)/100}}prev=cur}return out`));
  put('end', end);
  for (const f of [84, 87, 90, 94, 96, 98, 100, 104]) {
    await T(`await T.seek(${f},6);T.G.focusAnimActor('caleb');await T.raf(8);return 1`);
    await c.shot(`${out}/land_f${f}.jpg`);
  }
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
