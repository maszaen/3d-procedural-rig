// Tombol awal/akhir shot & key di shot pada shot yang DIPOTONG (`end` < awal shot berikutnya), celah, shot terakhir.
import fs from 'node:fs';
import { setup, results } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/shotend_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();await T.raf(6);return 1`);
  const cuts = await T(`return [...T.S.cuts].sort((a,b)=>a.frame-b.frame).map(c=>({id:c.id,f:c.frame,end:c.end??null}))`);
  put('cuts_before', cuts);
  const last = cuts.length - 1;
  await T(`T.S.setCutEnd(${JSON.stringify(cuts[1].id)},150,false);T.S.setCutEnd(${JSON.stringify(cuts[last].id)},800,false);await T.raf(6);return 1`);
  put('cuts_after', await T(`return [...T.S.cuts].sort((a,b)=>a.frame-b.frame).map(c=>({f:c.frame,end:c.end??null}))`));
  const click = (sel) => T(`const b=document.querySelector(${JSON.stringify(sel)});if(!b)return 'MISSING';b.click();await T.raf(6);return T.S.frame`);
  const cutAt = (f) => T(`const R=T.R;const cs=[...T.S.cuts].sort((a,b)=>a.frame-b.frame);let idx=-1;for(let i=0;i<cs.length;i++)if(cs[i].frame<=${f})idx=i;const c=cs[idx];const nx=cs[idx+1]?.frame??Infinity;const e=Math.min(c.end??Infinity,nx);return ${f}<e?c.frame:null`);
  const run = async (name, seekTo, seq) => {
    await T(`await T.seek(${seekTo});return 1`);
    const title = await T(`return document.querySelector('[data-shot-edge="end"]').title`);
    const got = [];
    for (const s of seq) got.push(await click(s));
    put(name, { seekTo, endTitle: title, got });
  };
  const E = '[data-shot-edge="end"]', S = '[data-shot-edge="start"]', N = '[data-shot-key="next"]', P = '[data-shot-key="prev"]';
  await run('A_dipotong_82_150', 100, [E, S]);
  put('A_cut_at_149_150', [await cutAt(149), await cutAt(150)]);
  await run('B_celah_200', 200, [E, S]);
  await run('C_terakhir_720_800', 750, [E, S]);
  await run('D_utuh_245_348', 300, [E, S]);
  await run('E_key_di_shot_dipotong', 140, [N, N, N, P]);
  put('F_range_100', await T(`await T.seek(100);const r=T.S.getActiveShotRange();return [r.startFrame,r.endFrame]`));
  // screenshot: playhead di frame terakhir shot 2 yang dipotong
  await T(`await T.seek(100);document.querySelector('[data-shot-edge="end"]').click();await T.raf(8);return 1`);
  const tl = await T(`const e=document.querySelector('[data-shot-nav]');let p=e;for(let i=0;i<5;i++)p=p.parentElement;const b=p.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]`);
  put('timeline_rect', tl);
  const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: tl[1], width: 1600, height: Math.min(tl[3], 1000 - tl[1]), scale: 1 } });
  fs.writeFileSync(`${out}/05_akhir_shot_dipotong.png`, Buffer.from(r.result.data, 'base64'));
  put('console', c.logs?.length ?? null);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
