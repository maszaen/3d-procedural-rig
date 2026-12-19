// Tombol key sebelumnya/berikutnya di shot aktif pada shot yang punya beberapa key.
import { setup, results } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/shotkeys_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();await T.raf(6);return 1`);
  const info = await T(`const S=T.S;const cuts=[...S.cuts].sort((a,b)=>a.frame-b.frame);const res=[];
    for(let i=0;i<cuts.length;i++){const end=i+1<cuts.length?cuts[i+1].frame-1:S.project.duration;const cam=S.cameras.find(c=>c.id===cuts[i].cameraId);const fr=new Set();
      for(const k of Object.keys(cam)){const v=cam[k];if(Array.isArray(v))for(const x of v)if(x&&typeof x.frame==='number'&&x.frame>=cuts[i].frame&&x.frame<=end)fr.add(x.frame)}
      res.push({i,f0:cuts[i].frame,end,keys:[...fr].sort((a,b)=>a-b)})}return res`);
  put('shots', info);
  const s = info.find((x) => x.keys.filter((k) => k > x.f0).length >= 2) ?? info.find((x) => x.keys.length >= 2);
  put('test_shot', s);
  if (s) {
    const btn = (t) => T(`const b=document.querySelector('[data-shot-nav] button[title=${JSON.stringify(t)}]');b.click();await T.raf(6);return T.S.frame`);
    await T(`await T.seek(${s.f0});return 1`);
    const seq = [];
    for (let i = 0; i < 3; i++) seq.push(await btn('Keyframe berikutnya di shot aktif'));
    seq.push(await btn('Keyframe sebelumnya di shot aktif'));
    seq.push(await btn('Ke frame akhir shot aktif'));
    seq.push(await btn('Ke frame awal shot aktif'));
    put('seq_next3_prev_end_start', seq);
  }
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
