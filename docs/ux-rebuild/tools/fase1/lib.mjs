import fs from 'node:fs';
import { connect, sleep } from './cdp.mjs';
export { sleep };
/** Buka app, pasang helper __T di halaman. */
export async function setup(outDir, url = 'http://127.0.0.1:5174/?film=last_bloom') {
  fs.mkdirSync(outDir, { recursive: true });
  const c = await connect();
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) {
    await sleep(2000);
    const r = await c.ev(`!!(window.rigmo && window.rigmo.session && !window.rigmo.engine.mapLoad?.active && window.rigmo.session.project)`);
    if (r === true) break;
  }
  await sleep(4000);
  const ok = await c.ev(`(async()=>{
    const R=window.rigmo,S=R.session,G=R.stage,E=R.engine;
    const res=performance.getEntriesByType('resource').map(e=>e.name);
    const u=(p)=>res.find(n=>n.includes(p));
    const train=await import(u('/src/sim/train.ts'));
    const raf=(n=1)=>new Promise(r=>{let k=0;const f=()=>{if(++k>=n)r();else requestAnimationFrame(f)};requestAnimationFrame(f)});
    const r3=(v)=>Math.round(v*1000)/1000;
    const yawOf=(q)=>{const x=2*(q.x*q.z+q.w*q.y),z=1-2*(q.x*q.x+q.y*q.y);return Math.atan2(x,z)};
    window.__T={R,S,G,E,train,raf,r3,
      async seek(f,n=6){S.seek(f);await raf(n);return S.exactFrame},
      pose(id){const wp=G.animEditor.finalPose(id)??G.slots.get(id)?.view.baseWP;if(!wp)return null;return {x:r3(wp.pelvis.x),y:r3(wp.pelvis.y),z:r3(wp.pelvis.z),g:r3(wp.groundY),yaw:r3(yawOf(wp.torsoQ)),handR:[r3(wp.hand[1].x),r3(wp.hand[1].y),r3(wp.hand[1].z)]}},
      horse(id){const p=G.horsePoseNow(id);return p?{x:r3(p.x),y:r3(p.y),z:r3(p.z),h:r3(p.heading)}:null},
      trainNow(){const s=train.trainFilm.shown;return s?{s:r3(s.s),speed:r3(s.speed),by:train.trainFilm.shownBy}:null},
      takes(id){return (S.animTrack(id)?.takes??[]).map(t=>({id:t.id,f0:t.f0,inF:t.inF,outF:t.outF,end:t.f0+(t.outF-t.inF),bi:t.blendIn??0,bo:t.blendOut??0,hold:!!t.hold,link:t.link??null,part:t.part,src:t.source??null}))},
      trainKeys(){return (S.animTrack('__train')?.ch['train.s']??[]).map(k=>({f:k.f,v:r3(k.v)}))},
      projJSON(){const p=S.project;return JSON.stringify({a:p.actorAnim??null,st:p.aiStage,d:p.duration,w:p.workArea,clips:Object.keys(p.actorAnim?.clips??{}).length})},
      rec(){const r=S.sceneRec;return r?{phase:r.phase,subj:r.subject.id,f0:r.startFrame,stop:r.stopFrame,horse:r.horseId,frame:r3(S.exactFrame)}:null},
      eng(){return {mode:E.settings.playtestMode,mounted:E.mountCtrl.state,horseSpeed:r3(E.horseLoco.speed),loco:{x:r3(E.loco.x),z:r3(E.loco.z),speed:r3(E.loco.speed??0)},ts:E.settings.timeScale,trainDriving:!!E.trainDriving,look:E.playerLookId,persistLocked:E.persistLocked,horseLocked:E.horseLocked,follow:E.settings.follow,view:S.viewMode,playing:S.playing}},
      async fps(ms=3000){let n=0;const t=performance.now();await new Promise(res=>{const f=()=>{n++;if(performance.now()-t<ms)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});return n/(ms/1000)},
      async issues(id,a,b){ // tampilkan frame a..b berurutan → cek live + scan
        for(let f=a;f<=b;f++){S.seek(f);await raf(3)}
        G.animEditor.scanActor(id,G.horseSlots);
        const m=G.animEditor.issuesOf(id);const out={n:0,frames:[],cats:{},sample:[]};
        for(const [f,arr] of m){if(f<a||f>b||!arr.length)continue;out.n++;out.frames.push(f);for(const i of arr){const k=(i.kind??i.code??i.type)+':'+(i.severity??i.level??'');out.cats[k]=(out.cats[k]||0)+1;if(out.sample.length<6)out.sample.push(f+' '+(i.msg??i.message??i.text??JSON.stringify(i)).slice(0,120))}}
        out.frames.sort((x,y)=>x-y);return out},
      async waitPhase(ph,ms=60000){const t=performance.now();while(performance.now()-t<ms){const r=S.sceneRec;if((ph===null&&!r)||(r&&r.phase===ph))return true;await raf(1)}return false},
      async waitFrame(f,ms=300000){const t=performance.now();while(performance.now()-t<ms){if(!S.sceneRec||S.exactFrame>=f)return S.exactFrame;await raf(1)}return -1},
      uiText(sel){const e=document.querySelector(sel);return e?e.innerText.trim():null},
      rect(sel){const e=document.querySelector(sel);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]},
    };
    return true})()`);
  if (ok !== true) throw new Error('setup gagal: ' + ok);
  return c;
}
/** simpan hasil bertahap */
export function results(file) {
  const R = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const put = (k, v) => {
    R[k] = v;
    fs.writeFileSync(file, JSON.stringify(R, null, 1));
    console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 600));
  };
  return { R, put };
}
/** klik subjek di panel Rekam lalu Mulai */
export async function startViaPicker(c, name) {
  const open = await c.ev(`!!document.querySelector('[data-scene-rec="main"]')`);
  if (!open) return 'no rec button';
  await c.ev(`window.__T.S.sceneRecPicker||document.querySelector('[data-scene-rec="main"]').click()`);
  await sleep(600);
  const pick = await c.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(name)}));if(!b)return null;b.click();return b.innerText.trim()})()`);
  await sleep(400);
  const go = await c.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Mulai rekam'));if(!b||b.disabled)return null;b.click();return 'ok'})()`);
  return { pick, go };
}
