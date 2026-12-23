// Rekam di scene: langsung naik kuda, kecepatan awal (tempomat), ragdoll kuda terekam (proyek baru, lewat UI).
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/recstart_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);

// helper halaman: pose sendi kuda dunia (lutut + kuku) dan ringkasan take
await T(`
  T.horseJoints=(m)=>{m.group.updateMatrixWorld(true);const j=m.computedJoints;const o=[];for(let i=0;i<4;i++){for(const v of [j.mid[i],j.hoof[i]]){const p=v.clone().applyMatrix4(m.group.matrixWorld);o.push([T.r3(p.x),T.r3(p.y),T.r3(p.z)])}}return o};
  T.bodyRoll=(m)=>{const q=m.bodyGroup.getWorldQuaternion(new m.group.quaternion.constructor());const up={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)};return T.r3(Math.acos(Math.max(-1,Math.min(1,up.y)))*180/Math.PI)};
  T.clip=(id)=>T.S.project.actorAnim?.clips?.[id]??null;
  return 1`);

async function openPicker() {
  await c.ev(`window.__T.S.sceneRecPicker||document.querySelector('[data-scene-rec="main"]').click()`);
  await sleep(700);
}
const btnRect = (re) =>
  c.ev(`(()=>{const re=new RegExp(${JSON.stringify(re)});const b=[...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&re.test(b.innerText.trim()));if(!b.length)return null;const r=b[0].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,b[0].innerText.trim()]})()`);
async function clickBtn(re) {
  const r = await btnRect(re);
  if (!r) return null;
  await c.click(r[0], r[1]);
  await sleep(400);
  return r[2];
}

try {
  // ── proyek baru: Walt + kuda Shadow 9 m di sebelahnya ──
  put('setup', await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Awal Rekam');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    for(const h of [...(T.S.project.aiStage.horses??[])])T.S.removeCastMember(h.id);
    T.S.selectAnimActor(null);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8,mount:'',startFoot:'scene',startHorse:'scene'});
    const sp=T.S.file.map.spawn;
    const w=T.S.spawnHuman('walt',{x:sp.x,z:sp.z,heading:0});
    const h=T.S.spawnHorse('h_shadow',{x:sp.x+9,z:sp.z+2,heading:0});
    window.__ids={w,h};await T.raf(20);
    return {w,h,sp:[sp.x,sp.z]}`));
  const fps = await T(`return await T.fps(3000)`);
  put('fps', fps);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(24,8);return 1`);

  // ── A. menu: Awal rekaman → Naik kuda = Kuda terdekat, Kuda = Gallop (klik mouse asli) ──
  await openPicker();
  put('A_menu_rows', await T(`return ['Awal rekaman','Naik kuda','Jalan kaki','Kuda'].map(t=>[...document.querySelectorAll('div')].some(d=>d.innerText.trim()===t))`));
  // Naik kuda: buka select (tombol berlabel "Seperti di scene") → pilih "Kuda terdekat"
  put('A_open_mount_select', await clickBtn('^Seperti di scene$'));
  put('A_pick_nearest', await clickBtn('^Kuda terdekat$'));
  put('A_open_horse_select', await clickBtn('^Ikut scene$'));
  put('A_pick_gallop', await clickBtn('^Gallop \\(14 m/s\\)$'));
  put('A_opts_after_clicks', await T(`return {mount:T.S.sceneRecOpts.mount,startHorse:T.S.sceneRecOpts.startHorse,pickerStillOpen:T.S.sceneRecPicker}`));
  put('A_walt_meta', await T(`return [...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&/^Walt/.test(b.innerText.trim())).map(b=>b.innerText.trim().replace(/\\s+/g,' '))`));
  await c.shot(out + '/A_menu.png', 'png');
  // klik Walt = mulai
  const startA = await clickBtn('^Walt');
  await T(`return await T.waitPhase('recording',60000)`);
  put('A_started', { startA, rec: await T(`return T.rec()`), eng: await T(`return T.eng()`), cruise: await T(`return T.E.recCruise`) });
  // 2 detik film tanpa tombol: tempomat menahan gallop
  const spA = [];
  for (let i = 0; i < 8; i++) {
    await T(`return await T.waitFrame(${24 + 6 * (i + 1)})`);
    spA.push(await T(`return {f:T.r3(T.S.exactFrame),horse:T.r3(T.E.horseLoco.speed),pace:T.r3(T.E.horsePaceProgress),cruise:!!T.E.recCruise,mounted:T.E.mountCtrl.state}`));
  }
  put('A_cruise_samples', spA);
  await c.shot(out + '/A_rec_hud.jpg');
  // belok kiri sebentar (A), tempomat tetap
  await c.key('a', 'down');
  await T(`return await T.waitFrame(${24 + 48 + 18})`);
  await c.key('a', 'up');
  put('A_after_steer', await T(`return {f:T.r3(T.S.exactFrame),horse:T.r3(T.E.horseLoco.speed),cruise:!!T.E.recCruise,heading:T.r3(T.E.horseLoco.heading)}`));
  await T(`return await T.waitFrame(${24 + 96})`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  put('A_result', await T(`return T.S.sceneRecResult?.text`));
  put('A_takes', await T(`return {walt:T.takes(__ids.w),shadow:T.takes(__ids.h)}`));
  // kecepatan kuda di take (per 6 frame) + posisi Walt di pelana
  put('A_take_speed', await T(`const o=[];let prev=null;for(let f=22;f<=120;f+=6){await T.seek(f,4);const h=T.horse(__ids.h);const w=T.pose(__ids.w);if(prev)o.push({f,ms:T.r3(Math.hypot(h.x-prev.x,h.z-prev.z)*24/6),waltToHorse:T.r3(Math.hypot(w.x-h.x,w.z-h.z)),waltY:w.y});prev=h}return o`));
  // frame awal (cut ke pelana) dari kamera tetap
  await T(`await T.seek(24,6);T.G.focusAnimActor(__ids.h);await T.raf(4);return 1`);
  for (const f of [22, 23, 24, 25, 27, 30]) {
    await T(`await T.seek(${f},6);return 1`);
    await c.shot(`${out}/A_play_f${f}.jpg`);
  }
  put('A_issues', await T(`return await T.issues(__ids.w,24,120)`));

  // ── B. Undo → jalan kaki dengan kecepatan awal Lari ──
  await c.ctrlZ();
  await sleep(800);
  put('B_after_undo', await T(`return {walt:T.takes(__ids.w).length,shadow:T.takes(__ids.h).length}`));
  await T(`T.S.setSceneRecOpts({mount:'',startFoot:'run'});await T.seek(24,8);return 1`);
  await openPicker();
  put('B_walt_meta', await T(`return [...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&/^Walt/.test(b.innerText.trim())).map(b=>b.innerText.trim().replace(/\\s+/g,' '))`));
  await clickBtn('^Walt');
  await T(`return await T.waitPhase('recording',60000)`);
  const spB = [];
  for (let i = 0; i < 6; i++) {
    await T(`return await T.waitFrame(${24 + 6 * (i + 1)})`);
    spB.push(await T(`return {f:T.r3(T.S.exactFrame),speed:T.r3(T.E.loco.speed),gait:T.E.loco.gaitLabel,cruise:!!T.E.recCruise,state:T.E.actions.state}`));
  }
  put('B_cruise_samples', spB);
  // W = ambil alih (jalan biasa 2 m/s)
  await c.key('w', 'down');
  const spB2 = [];
  for (let i = 0; i < 4; i++) {
    await T(`return await T.waitFrame(${60 + 8 * (i + 1)})`);
    spB2.push(await T(`return {f:T.r3(T.S.exactFrame),speed:T.r3(T.E.loco.speed),cruise:!!T.E.recCruise}`));
  }
  await c.key('w', 'up');
  put('B_takeover_samples', spB2);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  put('B_takes', await T(`return T.takes(__ids.w)`));
  put('B_take_speed', await T(`const o=[];let prev=null;for(let f=22;f<=60;f+=3){await T.seek(f,4);const w=T.pose(__ids.w);if(prev)o.push({f,ms:T.r3(Math.hypot(w.x-prev.x,w.z-prev.z)*24/3)});prev=w}return o`));
  await T(`await T.seek(24,6);T.G.focusAnimActor(__ids.w);await T.raf(4);return 1`);
  for (const f of [23, 24, 25, 26, 28, 31]) {
    await T(`await T.seek(${f},6);return 1`);
    await c.shot(`${out}/B_play_f${f}.jpg`);
  }
  put('B_issues', await T(`return await T.issues(__ids.w,20,96)`));
  await c.ctrlZ();
  await sleep(800);

  // ── C. Naik Shadow + canter → K (ragdoll kuda) → penunggang terlempar → kuda bangkit ──
  await T(`T.S.setSceneRecOpts({mount:__ids.h,startHorse:'canter',startFoot:'scene'});await T.seek(24,8);return 1`);
  await openPicker();
  await clickBtn('^Walt');
  await T(`return await T.waitPhase('recording',60000)`);
  await T(`window.__live=[];window.__liveOn=true;(function loop(){if(!window.__liveOn)return;const S=T.S;if(S.sceneRec&&S.sceneRec.phase==='recording'){window.__live.push({fe:S.exactFrame,j:T.horseJoints(T.E.horseView),roll:T.bodyRoll(T.E.horseView),rag:T.E.horseLoco.isRagdolling,state:T.E.horseLoco.specialState})}requestAnimationFrame(loop)})();return 1`);
  await T(`return await T.waitFrame(${24 + 24})`);
  await c.key('k');
  put('C_after_k', await T(`await T.raf(3);return {state:T.E.horseLoco.specialState,mounted:T.E.mountCtrl.state,human:T.E.actions.state,cruise:T.E.recCruise}`));
  await T(`return await T.waitFrame(${24 + 24 + 30})`);
  await c.shot(out + '/C_live_ragdoll.jpg');
  await T(`return await T.waitFrame(${24 + 24 + 130})`);
  put('C_end_state', await T(`return {state:T.E.horseLoco.specialState,human:T.E.actions.state,f:T.r3(T.S.exactFrame)}`));
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await T(`window.__liveOn=false;return 1`);
  await sleep(600);
  put('C_result', await T(`return T.S.sceneRecResult?.text`));
  const takesC = await T(`return {walt:T.takes(__ids.w),shadow:T.takes(__ids.h)}`);
  put('C_takes', takesC);
  put('C_clip', await T(`const t=T.S.animTrack(__ids.h).takes.find(t=>t.source==='scene');const cl=T.clip(t.clip);if(!cl)return null;const R=cl.horseRag;let m1=0,m2=0,first=-1,last=-1;if(R)for(let i=0;i<cl.n;i++){const m=R[i*13];if(m>0){if(first<0)first=i;last=i}if(Math.round(m)===1)m1++;else if(Math.round(m)===2)m2++}return {n:cl.n,hasRag:!!R,ragLen:R?.length,mode1:m1,mode2:m2,first,last}`));
  // putar ulang vs pose live di frame yang sama (lutut + kuku dunia, guling badan)
  put('C_playback_vs_live', await T(`const live=window.__live.filter(s=>Math.abs(s.fe-Math.round(s.fe))<0.12);const m=T.G.horseSlots.get(__ids.h).model;const rows=[];let maxRag=0,sumRag=0,nRag=0;
    for(const s of live){const f=Math.round(s.fe);await T.seek(f,3);const j=T.horseJoints(m);let mx=0;for(let k=0;k<8;k++)mx=Math.max(mx,Math.hypot(j[k][0]-s.j[k][0],j[k][1]-s.j[k][1],j[k][2]-s.j[k][2]));
      const roll=T.bodyRoll(m);const rag=!!(m.lastIK&&m.lastIK.rag);if(s.rag){maxRag=Math.max(maxRag,mx);sumRag+=mx;nRag++}rows.push({f,live:s.state,liveRoll:s.roll,playRoll:roll,playRag:rag,jointErrM:T.r3(mx)})}
    return {n:rows.length,nRag,maxRagErrM:T.r3(maxRag),meanRagErrM:T.r3(nRag?sumRag/nRag:0),rows:rows.filter((r,i)=>i%4===0)}`));
  // penunggang ikut terekam ragdoll (pinggul rendah sesudah terlempar)
  put('C_walt_pelvis', await T(`const o=[];for(const f of [40,48,52,56,62,70,90,120,160]){await T.seek(f,3);const w=T.pose(__ids.w);o.push({f,y:w.y,g:w.g})}return o`));
  // strip frame putar ulang ragdoll dari kamera tetap
  await T(`await T.seek(60,6);T.G.focusAnimActor(__ids.h);await T.raf(4);return 1`);
  const strip = [];
  for (let f = 44; f <= 200; f += 12) {
    await T(`await T.seek(${f},5);return 1`);
    const fn = `${out}/C_play_f${f}.jpg`;
    await c.shot(fn);
    strip.push(fn);
  }
  put('C_strip', strip.length);

  // ── D. Bake take kuda → pose key (frame ragdoll ikut, 47 float) → sama dengan take ──
  put('D_bake', await T(`const m=T.G.horseSlots.get(__ids.h).model;const t=T.S.animTrack(__ids.h).takes.find(t=>t.source==='scene');const fs=[50,58,66,74,90,110,130,150,170];const before=[];for(const f of fs){await T.seek(f,3);before.push(T.horseJoints(m))}
    const n=T.S.bakeTake(__ids.h,t.id);await T.raf(4);const pk=T.S.animTrack(__ids.h).poseKeys??[];const rag=pk.filter(k=>k.p.length===47&&k.p[34]>0).length;
    let mx=0;for(let i=0;i<fs.length;i++){await T.seek(fs[i],3);const j=T.horseJoints(m);for(let k=0;k<8;k++)mx=Math.max(mx,Math.hypot(j[k][0]-before[i][k][0],j[k][1]-before[i][k][1],j[k][2]-before[i][k][2]))}
    return {keys:n,poseKeys:pk.length,ragKeys:rag,maxDiffM:T.r3(mx),takesLeft:T.takes(__ids.h).length}`));
  put('logs', c.st.logs.slice(0, 12));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
