/**
 * Potret semua base map untuk pemilih map (public/maps/<id>.jpg).
 *   node scripts/map-thumbs.mjs [id ...]
 *   node scripts/map-thumbs.mjs gold_mine --look=wpit07,senja --out=/tmp/uji   membandingkan look di sebuah map
 *   node scripts/map-thumbs.mjs --suasana                                      gambar kecil preset (public/looks/<id>.jpg)
 * Base map baru: tambah satu baris sudut pandang di VIEWS.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openApp } from './app.mjs';

/** [mata, bidik, focal mm] */
const VIEWS = {
  copper_valley: [[34, 17, 46], [-8, 3, -8], 24],
  wpit07: [[196, 64, 176], [40, -6, 10], 24],
  gold_mine: [[96, 40, 96], [-18, -14, -8], 22],
  what_if: [[-22, 46, 92], [70, 24, 250], 24],
  np01: [[0.6, 2.1, 7.6], [0.2, 1.15, 0], 24],
  parkour: [[-18, 14, 25], [6, 1, -2], 26],
  rigmo_mart: [[-11, 5.4, 19], [1.5, 1.6, -1], 28],
};
const args = process.argv.slice(2), opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const moods = args.includes('--suasana');
const only = moods ? ['copper_valley'] : args.filter((a) => !a.startsWith('--'));
const looks = moods ? ['map', 'wpit07', 'pagi', 'senja', 'mendung', 'malam'] : (opt('look')?.split(',') ?? [undefined]);
const out = opt('out') ?? fileURLToPath(new URL(moods ? '../public/looks' : '../public/maps', import.meta.url));
mkdirSync(out, { recursive: true });
const { page, close } = await openApp({ width: 1200, height: 800 });
page.on('pageerror', (e) => console.log('GALAT', e.message.slice(0, 200)));
for (const [id, [eye, target, focal]] of Object.entries(VIEWS)) {
  if (only.length && !only.includes(id)) continue;
  const t0 = Date.now();
  await page.evaluate(async ({ id, eye, target, focal }) => {
    const R = window.rigmo, e = R.engine, S = R.session;
    S.setStudioMode('animate');
    S.setViewMode('viewfinder', false);
    S.showOverlays = false;
    S.createProject(id, { from: 'base', id });
    const cam = S.project.cinematography.cameras[0];
    Object.assign(cam, { eye, target, focal, aperture: 0 });
    S.project.cinematography.guides = 'none';
    S.project.cinematography.passepartout = 0;
    for (let i = 0; i < 400 && (e.activeMapSpec?.id !== S.map.id || e.mapLoad.active); i++) await new Promise((r) => setTimeout(r, 150));
    R.stage.viewportShading = e.viewportShading = 'rendered';
  }, { id, eye, target, focal });
  for (const look of looks) {
    const url = await page.evaluate(async ({ look, w, h }) => {
      const R = window.rigmo, e = R.engine, S = R.session;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (look) S.look.setPreset(look);
      // Beberapa frame supaya langit yang dipilih mulai dimuat, lalu tunggu fotonya.
      await wait(600);
      await e.look.ready;
      e.setRenderOverride({ w, h });
      await wait(1500);
      let shot = '';
      e.onAfterRender = (c) => { shot = c.toDataURL('image/jpeg', 0.92); };
      for (let i = 0; i < 200 && !shot; i++) await wait(50);
      e.onAfterRender = null;
      e.setRenderOverride(null);
      return shot;
    }, { look, w: moods ? 320 : 960, h: moods ? 180 : 540 });
    writeFileSync(`${out}/${moods ? look : look ? `${id}_${look}` : id}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + ' dtk');
}
await close();
