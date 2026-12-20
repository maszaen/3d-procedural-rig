// Ulang uji awal rekam dengan arah lari yang lega: gallop + tempomat (tanpa tombol), ragdoll kuda (K) sampai bangkit,
// putar ulang dari kamera samping. Proyek baru, mulai lewat menu Rekam.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/recstart2_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);

await T(`
  T.horseJoints=(m)=>{m.group.updateMatrixWorld(true);const j=m.computedJoints;const o=[];for(let i=0;i<4;i++){for(const v of [j.mid[i],j.hoof[i]]){const p=v.clone().applyMatrix4(m.group.matrixWorld);o.push([T.r3(p.x),T.r3(p.y),T.r3(p.z)])}}return o};
  T.bodyTilt=(m)=>{const q=m.bodyGroup.getWorldQuaternion(new m.group.quaternion.constructor());return T.r3(Math.acos(Math.max(-1,Math.min(1,1-2*(q.x*q.x+q.z*q.z))))*180/Math.PI)};
  T.clip=(id)=>T.S.project.actorAnim?.clips?.[id]??null;
  T.sideCam=(ids,f0,f1)=>{let sx=0,sz=0,n=0,h0=0;for(let f=f0;f<=f1;f+=4){const p=T.G.horsePoseNow(ids);if(p){sx+=p.x;sz+=p.z;n++;h0=p.heading}}return {sx,sz,n,h0}};
  return 1`);
async function openPicker() {
  await c.ev(`window.__T.S.sceneRecPicker||document.querySelector('[data-scene-rec="main"]').click()`);
  await sleep(700);
}
async function clickBtn(re) {
  const r = await c.ev(`(()=>{const re=new RegExp(${JSON.stringify(re)});const b=[...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&re.test(b.innerText.trim()));if(!b.length)return null;const r=b[0].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,b[0].innerText.trim()]})()`);
  if (!r) return null;
  await c.click(r[0], r[1]);
  await sleep(400);
  return r[2];
}
/** kamera tetap di samping lintasan kuda (frame a..b), tinggi `up` */
async function sideCamera(a, b, dist = 13, up = 4.5) {
  return T(`const pts=[];for(let f=${a};f<=${b};f+=4){await T.seek(f,2);const p=T.G.horsePoseNow(__ids.h);pts.push(p)}
    const cx=pts.reduce((s,p)=>s+p.x,0)/pts.length,cz=pts.reduce((s,p)=>s+p.z,0)/pts.length,gy=pts[0].y;
    const dx=pts[pts.length-1].x-pts[0].x,dz=pts[pts.length-1].z-pts[0].z;const L=Math.hypot(dx,dz)||1;
    const px=-dz/L,pz=dx/L;const span=Math.max(${dist},L*0.9);
    T.S.setViewMode('free',false);T.E.cam.freeOrbitPivot=null;T.E.cam.setFollow(false);
    T.E.cam.placeSpectator([cx+px*span,gy+${up},cz+pz*span],[cx,gy+0.9,cz]);await T.raf(3);return {cx:T.r3(cx),cz:T.r3(cz),travel:T.r3(L)}`);
}

try {
  put('setup', await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Awal Rekam 2');T.S.setStudioMode('animate');await T.raf(10);
    for(const a of [...T.S.project.aiStage.actors])T.S.removeCastMember(a.id);
    for(const h of [...(T.S.project.aiStage.horses??[])])T.S.removeCastMember(h.id);
    T.S.selectAnimActor(null);
    T.S.setSceneRecOpts({countdownSec:0,startFrom:'playhead',autoStop:'none',camera:'follow',others:'play',after:'hold',blend:8,mount:'*',startFoot:'scene',startHorse:'gallop'});
    const sp=T.S.file.map.spawn;const hx=sp.x+6,hz=sp.z+2;
    // arah dengan jalur lega terpanjang (tabrakan lingkaran 1 m, maks 70 m)
    const ter=T.E.terrain;let best=0,bd=-1;const out=[];
    for(let deg=0;deg<360;deg+=10){const h=deg*Math.PI/180;let d=0;for(let s=1;s<=70;s++){const x=hx+Math.sin(h)*s,z=hz+Math.cos(h)*s;ter.refY=0;const cc=ter.collideCircle(x,z,1.0,{x:0,z:0,nx:0,nz:0,hit:false},0);if(Math.hypot(cc.x-x,cc.z-z)>0.01)break;d=s}out.push(d);if(d>bd){bd=d;best=deg}}
    const w=T.S.spawnHuman('walt',{x:sp.x,z:sp.z,heading:best});
    const h=T.S.spawnHorse('h_shadow',{x:hx,z:hz,heading:best});
    window.__ids={w,h};await T.raf(20);
    return {w,h,heading:best,clear_m:bd,profile:out.join(',')}`));
  const fps = await T(`return await T.fps(3000)`);
  await T(`T.E.settings.timeScale=${Math.max(0.05, Math.min(1, +(fps / 24).toFixed(3)))};await T.seek(24,8);return 1`);
  put('fps', fps);

  // menu: baris Awal rekaman tidak terpotong
  await openPicker();
  put('menu_rows_overflow', await T(`return [...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&/^(Scene|Diam|Jalan|Lari)$/.test(b.innerText.trim())).map(b=>{const s=b.querySelector('span');return {t:b.innerText.trim(),cut:s?s.scrollWidth>s.clientWidth:false,w:Math.round(b.getBoundingClientRect().width)}})`));
  const mr = await T(`const el=[...document.querySelectorAll('div')].find(d=>d.innerText.trim().startsWith('Rekam siapa?')&&d.className.includes('w-[300px]'));if(!el)return null;const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]`);
  if (mr) await c.send('Page.captureScreenshot', { format: 'png', clip: { x: mr[0] - 6, y: mr[1] - 6, width: mr[2] + 12, height: mr[3] + 12, scale: 2 } }).then((r) => r.result?.data && (fs.writeFileSync(out + '/menu_awal_rekaman.png', Buffer.from(r.result.data, 'base64'))));

  // ── A2: langsung naik Shadow + gallop, 3 detik tanpa tombol ──
  await clickBtn('^Walt');
  await T(`return await T.waitPhase('recording',60000)`);
  put('A_start', await T(`return {eng:T.eng(),cruise:T.E.recCruise,horse:T.S.sceneRec?.horseId}`));
  const sp = [];
  for (let i = 0; i < 12; i++) {
    await T(`return await T.waitFrame(${24 + 6 * (i + 1)})`);
    sp.push(await T(`return {f:T.r3(T.S.exactFrame),ms:T.r3(T.E.horseLoco.speed),pace:T.r3(T.E.horsePaceProgress),cruise:!!T.E.recCruise,m:T.E.mountCtrl.state,gait:T.E.horseLoco.gaitLabel}`));
  }
  put('A_cruise', sp);
  put('A_hud_cruise', await T(`return T.uiText('[data-scene-rec-cruise]')`));
  await c.shot(out + '/A_rec_hud.jpg');
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await sleep(600);
  put('A_result', await T(`return T.S.sceneRecResult?.text`));
  put('A_takes', await T(`return {walt:T.takes(__ids.w),shadow:T.takes(__ids.h)}`));
  put('A_take_speed', await T(`const o=[];let prev=null;for(let f=24;f<=96;f+=6){await T.seek(f,3);const h=T.horse(__ids.h);const w=T.pose(__ids.w);if(prev)o.push({f,ms:T.r3(Math.hypot(h.x-prev.x,h.z-prev.z)*4),seat:T.r3(Math.hypot(w.x-h.x,w.z-h.z))});prev=h}return o`));
  put('A_issues', await T(`return await T.issues(__ids.w,24,96)`));
  put('A_cam', await sideCamera(23, 31, 5.5, 1.8));
  for (const f of [23, 24, 25, 26, 28, 31, 34, 40]) {
    await T(`await T.seek(${f},5);return 1`);
    await c.shot(`${out}/A_side_f${f}.jpg`);
  }
  await c.ctrlZ();
  await sleep(800);

  // ── C2: naik Shadow + canter, K di f36, tunggu kuda bangkit, F9 ──
  await T(`T.S.setSceneRecOpts({mount:__ids.h,startHorse:'canter'});await T.seek(24,8);T.S.setViewMode('free',false);return 1`);
  await openPicker();
  await clickBtn('^Walt');
  await T(`return await T.waitPhase('recording',60000)`);
  await T(`window.__live=[];window.__liveOn=true;(function loop(){if(!window.__liveOn)return;const S=T.S;if(S.sceneRec&&S.sceneRec.phase==='recording'){window.__live.push({fe:S.exactFrame,j:T.horseJoints(T.E.horseView),tilt:T.bodyTilt(T.E.horseView),st:T.E.horseLoco.specialState})}requestAnimationFrame(loop)})();return 1`);
  await T(`return await T.waitFrame(36)`);
  await c.key('k');
  put('C_after_k', await T(`await T.raf(2);return {f:T.r3(T.S.exactFrame),state:T.E.horseLoco.specialState,mounted:T.E.mountCtrl.state,human:T.E.actions.state,cruise:T.E.recCruise}`));
  await T(`return await T.waitFrame(60)`);
  await c.shot(out + '/C_live_ragdoll.jpg');
  // tunggu bangkit selesai (state 'none') atau batas f260
  put('C_wait_revive', await T(`const t=performance.now();let seen2=false;while(performance.now()-t<420000){const st=T.E.horseLoco.specialState;if(st==='ragdoll_revive')seen2=true;if(seen2&&st==='none')break;if(T.S.exactFrame>260)break;await T.raf(1)}return {f:T.r3(T.S.exactFrame),state:T.E.horseLoco.specialState,seenRevive:seen2}`));
  await T(`return await T.waitFrame(T.S.exactFrame+12)`);
  await c.key('F9');
  await T(`return await T.waitPhase(null,20000)`);
  await T(`window.__liveOn=false;return 1`);
  await sleep(600);
  put('C_result', await T(`return T.S.sceneRecResult?.text`));
  put('C_takes', await T(`return {walt:T.takes(__ids.w),shadow:T.takes(__ids.h)}`));
  const clipInfo = await T(`const t=T.S.animTrack(__ids.h).takes.find(t=>t.source==='scene');const cl=T.clip(t.clip);const R=cl.horseRag;let m1=0,m2=0,first=-1,last=-1,f2=-1;if(R)for(let i=0;i<cl.n;i++){const m=R[i*13];if(m>0){if(first<0)first=i;last=i}if(Math.round(m)===1)m1++;else if(Math.round(m)===2){m2++;if(f2<0)f2=i}}return {n:cl.n,f0:t.f0,hasRag:!!R,mode1:m1,mode2:m2,firstRag:first<0?null:t.f0+first,firstRevive:f2<0?null:t.f0+f2,lastRag:last<0?null:t.f0+last}`);
  put('C_clip', clipInfo);
  put('C_playback_vs_live', await T(`const live=window.__live.filter(s=>Math.abs(s.fe-Math.round(s.fe))<0.12);const m=T.G.horseSlots.get(__ids.h).model;const rows=[];const agg={ragdoll:[],ragdoll_revive:[],none:[]};
    for(const s of live){const f=Math.round(s.fe);if(f<33)continue;await T.seek(f,2);const j=T.horseJoints(m);let mx=0;for(let k=0;k<8;k++)mx=Math.max(mx,Math.hypot(j[k][0]-s.j[k][0],j[k][1]-s.j[k][1],j[k][2]-s.j[k][2]));
      (agg[s.st]??(agg[s.st]=[])).push(mx);rows.push({f,st:s.st,liveTilt:s.tilt,playTilt:T.bodyTilt(m),rag:m.lastIK?.rag?.mode??0,errM:T.r3(mx)})}
    const st=(a)=>a.length?{n:a.length,mean:T.r3(a.reduce((x,y)=>x+y,0)/a.length),p90:T.r3([...a].sort((x,y)=>x-y)[Math.floor(a.length*0.9)]),max:T.r3(Math.max(...a))}:null;
    return {ragdoll:st(agg.ragdoll),revive:st(agg.ragdoll_revive),after:st(agg.none),rows:rows.filter((r,i)=>i%5===0)}`));
  put('C_walt', await T(`const o=[];for(const f of [34,38,42,48,56,70,100,140]){await T.seek(f,2);const w=T.pose(__ids.w);o.push({f,pelvisAboveGround:T.r3(w.y-w.g)})}return o`));
  // strip putar ulang dari kamera samping
  const a0 = clipInfo.firstRag ?? 36;
  const a1 = Math.min((clipInfo.lastRag ?? 150) + 16, clipInfo.f0 + clipInfo.n - 1);
  put('C_cam', await sideCamera(a0 - 6, a1, 7.5, 2.6));
  const step = Math.max(4, Math.round((a1 - a0 + 6) / 15));
  const frames = [];
  for (let f = a0 - 6; f <= a1; f += step) {
    await T(`await T.seek(${f},5);return 1`);
    await c.shot(`${out}/C_side_f${f}.jpg`);
    frames.push(f);
  }
  put('C_frames', frames);
  put('C_issues_horse_take', await T(`return T.S.sceneRecResult?.ok`));
  put('logs', c.st.logs.slice(0, 12));
} catch (e) {
  put('ERROR', String(e?.stack || e));
}
await c.close();
