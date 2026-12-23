// Status mode di bar atas (bukan banner viewport) + tombol awal/akhir shot + cek em-dash di DOM.
import fs from 'node:fs';
import { setup, results, sleep } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/hdr_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
const shot = async (name, clip) => {
  const r = await c.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 2 } } : {}) });
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, "base64"));
};
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();await T.raf(10);return 1`);
  // tidak ada banner absolut di viewport
  const banner = `return [...document.querySelectorAll('div.absolute')].filter(d=>/SPECTATOR|REC —|EYEDROPPER|PRATINJAU/.test(d.innerText)).length`;
  put('idle_status', await T(`return T.uiText('[data-header-status]')`));
  await T(`T.S.setSpectatorPositioning(true);await T.raf(8);return 1`);
  put('fly_status', await T(`return T.uiText('[data-header-status]')`));
  put('fly_banner_in_viewport', await T(banner));
  await shot('01_terbang_full');
  await shot('01_terbang_header', { x: 0, y: 0, width: 1600, height: 28 });
  await T(`T.S.setAutoKey(true);await T.raf(8);return 1`);
  put('autokey_status', await T(`return T.uiText('[data-header-status]')`));
  put('autokey_banner_in_viewport', await T(banner));
  await shot('02_autokey_header', { x: 0, y: 0, width: 1600, height: 28 });
  await T(`T.S.setAutoKey(false);T.S.setSpectatorPositioning(false);await T.raf(8);return 1`);
  put('off_status', await T(`return T.uiText('[data-header-status]')`));
  // tombol navigasi shot aktif
  const cuts = await T(`return [...T.S.cuts].sort((a,b)=>a.frame-b.frame).map(c=>c.frame).concat([T.S.project.duration])`);
  put('cuts', cuts);
  await T(`await T.seek(${Math.round((cuts[0] + cuts[1]) / 2)});return 1`);
  const btn = (t) => T(`const b=document.querySelector('[data-shot-nav] button[title=${JSON.stringify(t)}]');if(!b)return 'MISSING';b.click();await T.raf(6);return T.S.frame`);
  put('shot_end', await btn('Ke frame akhir shot aktif'));
  put('shot_start', await btn('Ke frame awal shot aktif'));
  put('key_next', await btn('Keyframe berikutnya di shot aktif'));
  put('key_prev', await btn('Keyframe sebelumnya di shot aktif'));
  const r = await T(`return T.rect('[data-shot-nav]')`);
  put('shot_nav_rect', r);
  const tl = await T(`const e=document.querySelector('[data-shot-nav]');let p=e;for(let i=0;i<4;i++)p=p.parentElement;const b=p.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]`);
  await shot('03_timeline_header', { x: 0, y: tl[1] - 4, width: 1600, height: 34 });
  // em-dash di teks terlihat & tooltip
  put('emdash_dom', await T(`const hits=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.nodeValue.includes('\\u2014'))hits.push(n.nodeValue.trim().slice(0,80));
    for(const e of document.querySelectorAll('[title],[placeholder],option'))for(const a of ['title','placeholder'])if((e.getAttribute(a)||'').includes('\\u2014'))hits.push(a+': '+e.getAttribute(a).slice(0,80));return hits`));
  put('console_errors', await T(`return (window.__errs||[]).length`));
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
