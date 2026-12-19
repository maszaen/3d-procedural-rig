// Panel posisi kereta (jarak dari peron, tanpa slider rute) + Lock Camera to View saat Terbang nyala/mati.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/trainpos_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const mouse = (type, x, y, extra = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1, ...extra });
const shot = async (name, clip) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 2 } } : {}) });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const posNow = `const s=T.S.animValues('__train')['train.s'];const el=document.querySelector('[data-train-offset]');return {s:Math.round(s*10)/10,field:el?el.innerText.replace(/\\s+/g,' ').trim():null,info:el?el.nextElementSibling.innerText:null}`;
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.setAnimAutoKey(false);await T.raf(6);return 1`);
  await c.ev(`document.querySelector('button[aria-label="Animasi"]')?.click()`);
  await T(`T.S.selectAnimActor('__train');await T.raf(8);return 1`);
  await sleep(800);
  put('route_slider_gone', await T(`return ![...document.querySelectorAll('div')].some(d=>d.innerText&&/^Rute/.test(d.innerText.trim())&&d.className.includes('cursor-ew-resize'))`));
  put('km_in_panel', await T(`const p=document.querySelector('[data-train-offset]').closest('section')??document.body;return /\\bkm\\b(?!\\/h)/.test(p.innerText)`));
  put('start', await T(posNow));
  // klik peron pertama
  const st = await T(`const b=[...document.querySelectorAll('button')].find(b=>(b.title||'').startsWith('Taruh kereta tepat di peron'));const n=b.innerText.trim();b.click();await T.raf(6);return n`);
  put('station_clicked', st);
  put('after_station', await T(posNow));
  // seret field +100 px (perPx 0.1 → +10 m)
  const r = await T(`const b=document.querySelector('[data-train-offset] [data-bl-num]').getBoundingClientRect();return [b.x,b.y,b.width,b.height]`);
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy);
  for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', cx + i * 5, cy, { buttons: 1 }); await sleep(25); }
  await mouse('mouseReleased', cx + 100, cy);
  await sleep(250);
  put('drag_plus100px', await T(posNow));
  // ketik -25
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
  await sleep(250);
  await c.send('Input.insertText', { text: '-25' });
  await c.key('Enter');
  await sleep(250);
  put('typed_minus25', await T(posNow));
  const panel = await T(`const e=document.querySelector('[data-train-offset]');let p=e;while(p&&p.getBoundingClientRect().width<250)p=p.parentElement;const sec=e.closest('[data-bl-section]')??p.parentElement;const b=sec.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]`);
  put('panel_rect', panel);
  await shot('01_panel_posisi', { x: panel[0] - 4, y: Math.max(0, panel[1] - 120), width: panel[2] + 8, height: panel[3] + 160 });
  await T(`T.S.undo();T.S.undo();T.S.undo();await T.raf(4);return 1`);
  // Lock Camera to View vs Terbang
  const L = `return {fly:T.S.spectatorPositioning,lock:T.S.lockCameraToView}`;
  await T(`T.S.selectAnimActor(null);T.S.setLockCameraToView(false);await T.raf(3);return 1`);
  const fly = `document.querySelector('button[title^="Terbang"]').click();await T.raf(4);`;
  const lock = {};
  lock.a_start = await T(L);
  lock.b_fly_on = await T(fly + L);
  lock.c_fly_off = await T(fly + L);
  await T(`T.S.setLockCameraToView(true);return 1`);
  lock.d_lock_on_manual = await T(L);
  lock.e_fly_on = await T(fly + L);
  lock.f_fly_off_keeps_manual_lock = await T(fly + L);
  await T(`T.S.setLockCameraToView(false);return 1`);
  lock.g_fly_on = await T(fly + L);
  await T(`T.S.setLockCameraToView(false);await T.raf(3);return 1`);
  lock.h_unlock_ends_fly = await T(L);
  put('lock', lock);
  // lock tersimpan nyala lalu reload → mulai mati
  await T(`T.S.setLockCameraToView(true);return 1`);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
