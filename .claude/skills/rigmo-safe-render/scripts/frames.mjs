// Ambil frame film (detik FILM) → <outDir>/<prefix>_<t>.jpg.  Pakai: node frames.mjs <pack> <project> <outDir> <prefix> <t1> <t2> ...
import fs from 'node:fs';
import { connect, sleep, openProject } from './_cdp.mjs';
const [, , pack, project, outDir, prefix, ...times] = process.argv;
const c = await connect();
await c.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 2300, deviceScaleFactor: 1, mobile: false });
await c.send('Page.navigate', { url: 'http://localhost:5174/' });
await sleep(30000);
console.log(await c.ev(openProject(pack, project)));
for (const t of times) {
  const b64 = await c.ev(`(async()=>{const R=window.rigmo;const S=R.session;S.seek(Math.round(${t}*24));for(let i=0;i<12;i++)await new Promise(r=>requestAnimationFrame(r));const cv=R.engine.renderer.domElement;const url=await new Promise(r=>requestAnimationFrame(()=>r(cv.toDataURL('image/jpeg',0.85))));return url.split(',')[1]})()`);
  if (typeof b64 === 'string' && b64.length > 100) fs.writeFileSync(`${outDir}/${prefix}_${t}.jpg`, Buffer.from(b64, 'base64'));
  else console.log('gagal', t, b64);
}
await c.close();
