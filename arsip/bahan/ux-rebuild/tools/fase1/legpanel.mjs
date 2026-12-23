// Panel kereta: label rata-rata vs tetap + kecepatan di playhead setelah angka diketik.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/legpanel_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const snap = async (name) => {
  const pr = await T(`const a=document.querySelector('[data-train-offset]');const l=document.querySelector('[data-train-leg]');const A=a.getBoundingClientRect(),B=l.getBoundingClientRect();return [Math.round(A.x)-12,Math.round(A.y)-150,Math.round(A.width)+24,Math.round(B.bottom-A.y)+200]`);
  const shot = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: pr[0], y: Math.max(0, pr[1]), width: pr[2], height: Math.min(pr[3], 1000 - Math.max(0, pr[1])), scale: 2 } });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(shot.result.data, 'base64'));
};
const state = `const l=document.querySelector('[data-train-leg]');return {leg:l.innerText.replace(/\\s+/g,' '),hint:l.nextElementSibling?.innerText??null,info:[...document.querySelectorAll('div')].map(d=>d.innerText).find(t=>t&&/^2 key/.test(t))??null}`;
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.setAnimAutoKey(true);T.S.selectAnimActor('__train');await T.seek(189);T.S.setAnimValues('__train',{'train.s':5900},{explicit:true});await T.seek(309);T.S.setAnimValues('__train',{'train.s':5960},{explicit:true});await T.seek(240);await T.raf(6);return 1`);
  if (!(await T(`return !!document.querySelector('[data-train-leg]')`))) await c.ev(`document.querySelector('button[aria-label="Animasi"]')?.click()`);
  await sleep(600);
  put('before', await T(state));
  await snap('02_rata_rata');
  const r = await T(`const b=document.querySelector('[data-train-leg] [data-bl-num]').getBoundingClientRect();return [b.x,b.y,b.width,b.height]`);
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  const mouse = (type, x, y) => c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
  await sleep(250);
  await c.send('Input.insertText', { text: '40' });
  await c.key('Enter');
  await sleep(400);
  put('after_40', await T(state));
  await snap('03_tetap_40');
  put('undo', await T(`T.S.undo();await T.raf(6);return document.querySelector('[data-train-leg]').innerText.replace(/\\s+/g,' ')`));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
