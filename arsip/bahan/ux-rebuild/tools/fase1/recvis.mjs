// Ragdoll kuda: screenshot LIVE selama rekam vs PUTAR ULANG take di frame yang sama, dari pose kamera yang sama.
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
// argv[3] = 'Shadow' → subjek kuda langsung (kamera ikut kuda: fase bangkit terlihat dekat)
const SUBJ = process.argv[3] || 'Walt';
const { put } = results(out + '/recvis_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
async function clickBtn(re) {
  const r = await c.ev(`(()=>{const re=new RegExp(${JSON.stringify(re)});const b=[...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&re.test(b.innerText.trim()));if(!b.length)return null;const r=b[0].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,b[0].innerText.trim()]})()`);
  if (!r) return null;
  await c.click(r[0], r[1]);
  await sleep(400);
  return r[2];
}
try {
  put('setup', await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Ragdoll Kuda');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    for(const h of [...(T.S.project.aiStage.horses??[])])T.S.removeCastMember(h.id);
    T.S.selectAnimActor(null);
    const sp=T.S.file.map.spawn;const hx=sp.x+6,hz=sp.z+2;
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8,mount:'*',startFoot:'scene',startHorse:'gallop'});
    const w=T.S.spawnHuman('walt',{x:sp.x,z:sp.z,heading:270});
    const h=T.S.spawnHorse('h_shadow',{x:hx,z:hz,heading:270});
    window.__ids={w,h};await T.raf(20);return {w,h}`));
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(24,8);return 1`);
  await T(`T.S.sceneRecPicker||document.querySelector('[data-scene-rec="main"]').click();return 1`);
  await sleep(700);
  await clickBtn('^' + SUBJ);
  await T(`return await T.waitPhase('recording',60000)`);
  await T(`return await T.waitFrame(40)`);
  await c.key('k'); // ragdoll kuda saat gallop 14 m/s
  const live = [];
  const snap = async (tag) => {
    const cam = await T(`const cam=T.E.cam.camera;const d=new cam.position.constructor();cam.getWorldDirection(d);return {fe:T.S.exactFrame,eye:[cam.position.x,cam.position.y,cam.position.z],tgt:[cam.position.x+d.x*6,cam.position.y+d.y*6,cam.position.z+d.z*6],fov:cam.fov,st:T.E.horseLoco.specialState}`);
    await c.shot(`${out}/live_${tag}.jpg`);
    live.push({ tag, ...cam });
  };
  for (const f of [44, 50, 58, 70, 90]) {
    await T(`return await T.waitFrame(${f})`);
    await snap('f' + f);
  }
  put('wait_revive', await T(`const t=performance.now();while(performance.now()-t<420000){if(T.E.horseLoco.specialState==='ragdoll_revive')break;if(T.S.exactFrame>300)break;await T.raf(1)}return {f:T.r3(T.S.exactFrame),st:T.E.horseLoco.specialState}`));
  for (const d of [6, 14, 22, 30, 38, 46]) {
    await T(`const f0=T.S.exactFrame;return await T.waitFrame(f0+${d === 6 ? 6 : 8})`);
    await snap('rev' + d);
  }
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  put('result', await T(`return T.S.sceneRecResult?.text`));
  put('live', live.map((l) => ({ tag: l.tag, fe: Math.round(l.fe * 100) / 100, st: l.st, fov: l.fov })));
  // putar ulang di frame terdekat, kamera tepat di pose kamera live
  for (const l of live) {
    await T(`T.S.setViewMode('free',false);T.E.cam.freeOrbitPivot=null;T.E.cam.setFollow(false);await T.seek(${Math.round(l.fe)},6);
      T.E.cam.placeSpectator(${JSON.stringify(l.eye)},${JSON.stringify(l.tgt)});T.E.cam.camera.fov=${l.fov};T.E.cam.camera.updateProjectionMatrix();await T.raf(4);return 1`);
    await c.shot(`${out}/play_${l.tag}.jpg`);
  }
  put('logs', c.st.logs.slice(0, 10));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
