// DOF: kamera shot ber-aperture → viewfinder di dalam shot ada DOF, di celah tanpa shot & pandangan bebas 0.
// + screenshot panel kereta dengan field "Kecepatan tetap".
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/dofpanel_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();await T.raf(6);const cs=[...T.S.cuts].sort((a,b)=>a.frame-b.frame);
    T.S.setCutEnd(cs[1].id,150,false);const cam=T.S.cameras.find(x=>x.id===cs[1].cameraId);cam.aperture=6;cam.opticsKeys=[];T.G.viewportShading='rendered';await T.raf(3);return cam.id`);
  const dof = (f, mode) => T(`T.S.setViewMode('${mode}',false);await T.seek(${f},4);const r=T.G.resolveRenderCamera(0,1.6);return {f:${f},mode:'${mode}',shotAperture:T.G.lastEvaluatedShot.aperture,cut:T.G.lastEvaluatedShot.cutId||'(tanpa shot)',dofAperture:r.dofAperture}`);
  put('dof', [await dof(100, 'viewfinder'), await dof(200, 'viewfinder'), await dof(100, 'free'), await dof(200, 'free')]);
  await T(`T.G.viewportShading='material';T.S.setViewMode('free',false);return 1`);
  // panel kereta: 2 key → field kecepatan tetap
  await T(`T.S.setAnimAutoKey(true);T.S.selectAnimActor('__train');await T.seek(189);T.S.setAnimValues('__train',{'train.s':5900},{explicit:true});await T.seek(309);T.S.setAnimValues('__train',{'train.s':5960},{explicit:true});await T.seek(240);await T.raf(6);return 1`);
  if (!(await T(`return !!document.querySelector('[data-train-leg]')`))) await c.ev(`document.querySelector('button[aria-label="Animasi"]')?.click()`);
  await sleep(600);
  const pr = await T(`const a=document.querySelector('[data-train-offset]');const l=document.querySelector('[data-train-leg]');if(!a||!l)return null;const A=a.getBoundingClientRect(),B=l.getBoundingClientRect();return [Math.round(A.x)-12,Math.round(A.y)-150,Math.round(A.width)+24,Math.round(B.bottom-A.y)+200]`);
  put('panel_rect', pr);
  if (pr) {
    const shot = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: pr[0], y: Math.max(0, pr[1]), width: pr[2], height: Math.min(pr[3], 1000 - Math.max(0, pr[1])), scale: 2 } });
    if (shot.result?.data) fs.writeFileSync(`${out}/01_panel_kecepatan.png`, Buffer.from(shot.result.data, 'base64'));
    put('leg_text', await T(`return document.querySelector('[data-train-leg]').innerText.replace(/\\s+/g,' ')`));
  }
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
