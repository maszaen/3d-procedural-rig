// Bar atas saat Auto-key + Terbang di lebar 1600 & 1280.
import fs from 'node:fs';
import { setup, results } from './lib.mjs';
const out = process.argv[2];
const { put } = results(out + '/hdr2_results.json');
const c = await setup(out);
const T = (x) => c.ev(`(async()=>{const T=window.__T;${x}})()`);
try {
  await T(`T.S.setStudioMode('animate');T.S.pause();T.S.setSpectatorPositioning(true);T.S.setAutoKey(true);await T.raf(10);return 1`);
  for (const w of [1600, 1280]) {
    await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false });
    await T(`await T.raf(10);return 1`);
    put('rects_' + w, await T(`return {status:T.rect('[data-header-status]'),saved:T.rect('[data-save-state]')}`));
    const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: 28, scale: 2 } });
    fs.writeFileSync(`${out}/04_autokey_header_${w}.png`, Buffer.from(r.result.data, 'base64'));
  }
  await T(`T.S.setAutoKey(false);T.S.setSpectatorPositioning(false);return 1`);
} catch (e) { put('ERROR', String(e?.stack || e)); }
await c.close();
