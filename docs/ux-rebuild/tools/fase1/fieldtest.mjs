// Uji perilaku number field Blender dengan event mouse/keyboard asli (CDP Input.*).
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/field_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const mouse = (type, x, y, extra = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1, ...extra });
const rectOf = (txt) => c.ev(`(()=>{const el=[...document.querySelectorAll('[data-bl-num]')].find(e=>e.innerText.trim().startsWith(${JSON.stringify(txt)}));if(!el)return null;const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})()`);
const opts = () => T(`return {cd:T.S.sceneRecOpts.countdownSec,blend:T.S.sceneRecOpts.blend}`);
try {
  await T(`if(T.S.project.id!=='last_bloom_s01')T.S.selectProject('last_bloom_s01');T.S.setStudioMode('animate');T.S.pause();T.S.setSceneRecOpts({countdownSec:5,blend:8});await T.raf(4);return 1`);
  await c.ev(`document.querySelector('[data-scene-rec="options"]').click()`);
  await sleep(600);
  let r = await rectOf('Detik');
  put('field_rect', r);
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
  await mouse('mouseMoved', cx, cy);
  await sleep(200);
  put('arrows_on_hover', await c.ev(`[...document.querySelectorAll('[data-bl-num]')].find(e=>e.innerText.trim().startsWith('Detik')).querySelectorAll('svg').length`));
  // panah kanan
  const rx = r[0] + r[2] - 6;
  await mouse('mouseMoved', rx, cy); await mouse('mousePressed', rx, cy); await mouse('mouseReleased', rx, cy);
  await sleep(200);
  put('right_arrow', await opts());
  const lx = r[0] + 6;
  await mouse('mouseMoved', lx, cy); await mouse('mousePressed', lx, cy); await mouse('mouseReleased', lx, cy);
  await sleep(200);
  put('left_arrow', await opts());
  // seret +60 px
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy);
  for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', cx + i * 5, cy, { buttons: 1 }); await sleep(30); }
  await mouse('mouseReleased', cx + 60, cy);
  await sleep(200);
  put('drag_plus60px', await opts());
  // klik tanpa gerak → ketik ekspresi
  await mouse('mouseMoved', cx, cy); await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
  await sleep(250);
  put('edit_input', await c.ev(`(()=>{const i=document.activeElement;return i&&i.tagName==='INPUT'?{val:i.value,selAll:i.selectionStart===0&&i.selectionEnd===i.value.length}:null})()`));
  await c.send('Input.insertText', { text: '2*3' });
  await c.key('Enter');
  await sleep(250);
  put('typed_2x3', await opts());
  // Esc membatalkan
  await mouse('mousePressed', cx, cy); await mouse('mouseReleased', cx, cy);
  await sleep(200);
  await c.send('Input.insertText', { text: '25' });
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(250);
  put('esc_cancel', { opts: await opts(), popoverStillOpen: !!(await rectOf('Detik')) });
  if (!(await rectOf('Detik'))) { await c.ev(`document.querySelector('[data-scene-rec="options"]').click()`); await sleep(500); }
  r = await rectOf('Detik');
  const cx2 = r[0] + r[2] / 2, cy2 = r[1] + r[3] / 2;
  // Ctrl-Wheel
  await mouse('mouseMoved', cx2, cy2);
  await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx2, y: cy2, deltaX: 0, deltaY: -100, modifiers: 2 });
  await sleep(250);
  put('ctrl_wheel_up', await opts());
  // Backspace saat hover → bawaan (5)
  await c.key('Backspace');
  await sleep(250);
  put('hover_backspace_reset', await opts());
  // ekspresi dengan satuan: field Blend "8 f"
  await c.key('Escape');
  await sleep(300);
  // Minus negasi: field Location X kamera (tanpa batas)
  await c.ev(`document.body.click()`);
  await sleep(300);
  const lr = await c.ev(`(()=>{const el=[...document.querySelectorAll('[data-bl-num]')].find(e=>/^X\\s/.test(e.innerText.trim()));if(!el)return null;const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height,el.innerText.trim()]})()`);
  put('locx_rect', lr);
  if (lr) {
    await mouse('mouseMoved', lr[0] + lr[2] / 2, lr[1] + lr[3] / 2);
    await sleep(150);
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '-', code: 'Minus', windowsVirtualKeyCode: 189, text: '-' });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '-', code: 'Minus', windowsVirtualKeyCode: 189 });
    await sleep(300);
    const after = await c.ev(`[...document.querySelectorAll('[data-bl-num]')].find(e=>/^X\\s/.test(e.innerText.trim()))?.innerText.trim()`);
    put('minus_negate', { before: lr[4], after });
    await c.ctrlZ();
    await sleep(300);
    put('after_undo', await c.ev(`[...document.querySelectorAll('[data-bl-num]')].find(e=>/^X\\s/.test(e.innerText.trim()))?.innerText.trim()`));
  }
  put('logs', c.st.logs.slice(0, 10));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
