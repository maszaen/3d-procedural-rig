// Render film penuh → renders/<job>/<job>.mp4 (dev server menyusun JPEG+WAV via ffmpeg).
// Pakai: node render.mjs <pack> <project> <job> [width height]   (default 1080×1920)
import { connect, sleep, openProject } from './_cdp.mjs';
const [, , pack, project, job, w = '1080', h = '1920'] = process.argv;
const c = await connect();
await c.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 2300, deviceScaleFactor: 1, mobile: false });
await c.send('Page.navigate', { url: 'http://localhost:5174/' });
await sleep(30000);
console.log(await c.ev(openProject(pack, project)));
console.log(await c.ev(`(async()=>{const j=await window.rigmo.stage.startFilmRender({job:'${job}',width:${w},height:${h},scope:'current'});return ['start',j.total]})()`));
for (;;) {
  await sleep(15000);
  const st = await c.ev(`(()=>{const j=window.rigmo.stage.renderJob;return j?[j.state,j.globalIndex,j.total,(j.progress*100).toFixed(1)]:null})()`);
  console.log(new Date().toLocaleTimeString(), JSON.stringify(st));
  if (!st || ['done', 'error', 'cancelled'].includes(st[0])) break;
}
await c.close();
