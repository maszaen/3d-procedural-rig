// Field "Akhir" di header timeline: panjang scene baru, ketik ekspresi, seret, undo, work area ikut.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/sceneend_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const mouse = (type, x, y, extra = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1, ...extra });
const st = `const p=T.S.project;const e=document.querySelector('[data-scene-end]');return {dur:p.duration,work:[...p.workArea],field:e.innerText.replace(/\\s+/g,' '),sec:e.nextElementSibling.innerText}`;
const shot = async (name, w) => {
  const r = await T(`const e=document.querySelector('[data-shot-nav]');let p=e;while(p&&p.getBoundingClientRect().width<${w - 20})p=p.parentElement;const b=p.getBoundingClientRect();return [Math.round(b.y),Math.round(b.height)]`);
  const s = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: r[0], width: w, height: 30, scale: 2 } });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(s.result.data, 'base64'));
};
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.createProject('Uji Panjang');T.S.setStudioMode('animate');await T.raf(20);return 1`);
  await sleep(1500);
  put('new_scene', await T(st));
  await shot('01_header_akhir_1600', 1600);
  const r = await T(`const b=document.querySelector('[data-scene-end] [data-bl-num]').getBoundingClientRect();return [b.x,b.y,b.width,b.height]`);
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
  await sleep(250);
  await c.send('Input.insertText', { text: '30*24' });
  await c.key('Enter');
  await sleep(400);
  put('typed_30x24', await T(st));
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy);
  for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', cx + i * 5, cy, { buttons: 1 }); await sleep(25); }
  await mouse('mouseReleased', cx + 100, cy);
  await sleep(400);
  put('drag_plus100px', await T(st));
  put('undo1', await T(`T.S.undo();await T.raf(4);${st.replace('return', 'return')}`));
  put('undo2', await T(`T.S.undo();await T.raf(4);${st.replace('return', 'return')}`));
  // work area 0..dur-1 (gaya lama) lalu panjangkan → work area ikut
  await T(`T.S.setWorkArea(0,T.S.project.duration-1);T.S.updateProjectMeta(T.S.project.id,{duration:480});await T.raf(4);return 1`);
  put('work_follows_from_dur_minus_1', await T(st));
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  await T(`await T.raf(8);return 1`);
  await shot('02_header_akhir_1280', 1280);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
