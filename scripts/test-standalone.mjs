/** Uji jalur keluar masuk di aplikasi desktop: skrip project, editan dari luar, perintah `rigmo`, file .rigmo, dan render.
 *    npm run test:standalone */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ALL_FORMATS, EncodedPacketSink, FilePathSource, Input } from 'mediabunny';
import { clean, installed, quit, root, start } from './desktop-app.mjs';

const t0 = Date.now(), cli = join(process.cwd(), 'scripts', 'rigmo.mjs'), sound = join(process.cwd(), 'public', 'audio', 'sfx', 'horse_snort.mp3');
// Yang terpasang dipanggil lewat `rigmo` di folder kerjanya, tanpa Node dan tanpa kode sumber.
const rigmo = async (...args) => (await promisify(execFile)(...(installed ? [join(root, process.platform === 'win32' ? 'rigmo.cmd' : 'rigmo'), args] : [process.execPath, [cli, ...args]]), { cwd: root, shell: installed && process.platform === 'win32' })).stdout;
let n = 0;
const ok = (v, text) => {
  assert.ok(v, text);
  n++;
  if (process.env.RINCI) console.log(((Date.now() - t0) / 1000).toFixed(1), text);
};
const { app, page, errors } = await start();
try {
  const S = (f, a) => page.evaluate(([src, a]) => new Function('S', 'a', `return (${src})(S, a)`)(window.rigmo.session, a), [f.toString(), a]);
  const until = (f, a) => page.waitForFunction(([src, a]) => new Function('S', 'a', `return (${src})(S, a)`)(window.rigmo.session, a), [f.toString(), a], { timeout: 15000 });
  /* Dialog sistem dijawab oleh uji. */
  const answer = (p) => app.evaluate(({ dialog }, p) => {
    dialog.showSaveDialog = async () => ({ filePath: p.save ?? '' });
    dialog.showOpenDialog = async () => ({ filePaths: p.open ?? [] });
  }, p);
  await page.evaluate(async () => {
    await window.rigmo.session.newProject('Uji Keluar Masuk', 'parkour');
    window.rigmo.session.setStudioMode('animate');
  });
  const home = join(root, 'projects', 'uji_keluar_masuk'), scene = join(home, 'scenes', readdirSync(join(home, 'scenes'))[0]);

  if (installed) {
    for (const f of ['AGENTS.md', 'CLAUDE.md', 'tsconfig.json']) ok(existsSync(join(root, f)), `${f} disiapkan di folder kerja`);
    ok(await page.evaluate(() => window.rigmoDesktop.folder().then((f) => !f.fixed)), 'folder kerja bisa diganti');
  }

  /* Skrip ditulis di disk, langsung dipakai. Salah tulis tidak menghentikan aplikasi. */
  const script = (text) => writeFileSync(join(home, 'skrip', 'index.ts'), text);
  mkdirSync(join(home, 'skrip'));
  script(`import { registerFilmSet } from 'rigmo/studio/filmSets';\nimport * as THREE from 'three';\n(window as any).tanda = [typeof registerFilmSet, new THREE.Vector3(1, 2, 2).length() as number];`);
  await page.waitForFunction(() => window.tanda, null, { timeout: 15000 });
  assert.deepEqual(await page.evaluate(() => window.tanda), ['function', 3]);
  ok(await S((S) => S.scriptError === ''), 'skrip project dimuat dari disk dan memakai mesin yang sedang berjalan');
  script(`import './hilang';`);
  await until((S) => S.scriptError.includes('hilang'));
  ok((await page.getByText('Script error').count()) === 1, 'skrip yang salah diberitahukan');
  const id = await S((S) => S.project.id);
  script(`import { registerFilmSet } from 'rigmo/studio/filmSets';\nregisterFilmSet('${id}', { build: () => ({ update: () => { throw new Error('jatuh'); }, hide() {} }) });`);
  await until((S) => S.scriptError === 'jatuh');
  ok(errors.length === 0, 'kesalahan di tengah skrip tidak menghentikan editor');
  // Film kartun disusun dari modul aplikasi, langsung dari folder project.
  script(`import { Stage } from 'rigmo/studio/acting/stage';
import { Crowd } from 'rigmo/studio/acting/crowd';
import { juggler } from 'rigmo/studio/acting/activities';
import { filmRules } from 'rigmo/studio/acting/rules';
const stage = new Stage({ id: '${id}', pace: 1.4 });
stage.show.shot('halo', 48, { cam: [{ f: 0, eye: [0, 1.6, 5], at: [0, 1.2, 0] }] }, () => {});
juggler(new Crowd(stage), { id: 'tukang', look: 'hank' }, { x: 0, z: 0, yaw: 90 });
stage.add((set) => (t, on) => { (window as any).panggung = { benda: set.children.length, t, kuda: on.horses?.size }; });
stage.open();
(window as any).aturan = [...filmRules(stage, { crowd: 1 })].filter(([ok]) => !ok).map(([, name]) => name);`);
  await page.waitForFunction(() => window.panggung, null, { timeout: 15000 });
  const drawn = await page.evaluate(() => ({ ...window.panggung, aturan: window.aturan }));
  ok(drawn.benda >= 5 && drawn.aturan.length === 0, `panggung akting jalan dari folder project: ${JSON.stringify(drawn)}`);
  script('export {};');
  await until((S) => S.scriptError === '');

  /* File scene diedit dari luar. */
  const edited = JSON.parse(readFileSync(scene, 'utf8'));
  writeFileSync(scene, JSON.stringify({ ...edited, title: 'Diedit dari luar' }));
  await until((S) => S.project.title === 'Diedit dari luar');
  await S((S) => S.undo());
  ok(await S((S) => S.project.title === 'Scene 01'), 'editan dari luar langsung tampil dan bisa dibatalkan');
  await S((S) => S.saveNow());
  ok(readFileSync(scene, 'utf8').includes('"Scene 01"') && (await S((S) => S.saveState)) === 'saved', 'tulisan sendiri tidak dianggap bentrok');
  await S((S) => { S.updateProjectMeta(S.project.id, { title: 'Diedit di sini' }); });
  writeFileSync(scene, JSON.stringify({ ...edited, title: 'Diedit bersamaan' }));
  await until((S) => S.saveState === 'conflict');
  ok(await S((S) => S.project.title === 'Diedit di sini'), 'editan di dua tempat tidak saling menimpa');
  await S((S) => S.resolveConflict('mine'));

  /* Perintah dari luar. */
  const status = JSON.parse(await rigmo('status'));
  ok(status.project === 'uji_keluar_masuk' && status.script === 'baik', 'rigmo status');
  writeFileSync(join(root, 'ubah.ts'), `export default ({ session }: { session: any }) => { session.addCamera([4, 3, 8], [0, 1, 0], 28); return session.cameras.length as number; };`);
  ok(JSON.parse(await rigmo('jalankan', 'ubah.ts')).result === 2, 'rigmo jalankan mengubah project yang terbuka');
  await S((S) => S.undo());
  ok(await S((S) => S.cameras.length === 1), 'hasilnya satu langkah undo');
  await S((S) => { S.setViewMode('free', false); S.seek(33); });
  await rigmo('gambar', '--frame=4', '--lebar=480', '--keluar=gambar');
  ok(readFileSync(join(root, 'gambar', '00004.jpg')).length > 5000 && (await S((S) => S.frame === 33 && S.viewMode === 'free')), 'rigmo gambar, dan layar user kembali seperti semula');
  await assert.rejects(rigmo('buka', 'tidak_ada'), /does not exist/);

  /* Suara milik project, lalu project utuh jadi satu file dan dibuka lagi. */
  copyFileSync(sound, join(root, 'dengus kuda.mp3'));
  ok(await page.evaluate(async () => (await fetch('/__rigmo_media/uji_keluar_masuk/dengus%20kuda.mp3', { method: 'POST', body: await (await fetch('/audio/sfx/horse_snort.mp3')).arrayBuffer() })).json().then((r) => r.name === 'dengus-kuda.mp3')), 'suara masuk ke folder project');
  await S((S) => { S.project.aiStage.music = [{ url: 'media/dengus-kuda.mp3', f0: 2, f1: 40, gain: 1, fadeIn: 0, fadeOut: 0, direct: true }]; S.commit(); });
  await answer({ save: join(root, 'cadangan.rigmo') });
  await page.keyboard.press('Control+Shift+s');
  await until((S) => S.sceneRecResult?.text.startsWith('Project saved'));
  ok(readFileSync(join(root, 'cadangan.rigmo')).subarray(0, 2).toString() === 'PK', 'project tersimpan sebagai satu file');
  await answer({ open: [join(root, 'cadangan.rigmo')] });
  await page.keyboard.press('Control+o');
  await page.getByRole('button', { name: 'Use Scripts' }).click();
  await until((S) => S.docId === 'uji_keluar_masuk_2');
  const copy = join(root, 'projects', 'uji_keluar_masuk_2');
  ok(existsSync(join(copy, 'media', 'dengus-kuda.mp3')) && existsSync(join(copy, 'skrip', 'index.ts')), 'suara dan skripnya ikut');

  /* Bagian project sebagai file sendiri. */
  await S((S) => { S.look.set('contrast', 2.5); });
  for (const [menu, kind] of [['Export Scene Look…', 'look'], ['Export Scene Map…', 'map'], ['Export Selected Camera…', 'kamera']]) {
    await answer({ save: join(root, `${kind}.rigmo`) });
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await page.getByRole('button', { name: menu }).click();
    for (let i = 0; i < 50 && !existsSync(join(root, `${kind}.rigmo`)); i++) await page.waitForTimeout(100);
    ok(JSON.parse(readFileSync(join(root, `${kind}.rigmo`), 'utf8')).rigmo === kind, `ekspor ${kind}`);
  }
  await S((S) => S.look.reset('contrast'));
  await answer({ open: ['look', 'map', 'kamera'].map((k) => join(root, `${k}.rigmo`)) });
  await page.keyboard.press('Control+o');
  await until((S) => S.cameras.length === 2);
  ok(await S((S) => S.look.at().contrast === 2.5 && S.mapLib.items.length === 1), 'look, map, dan kamera masuk lagi');

  /* Suara dari file, digeser dan dipotong di timeline. */
  await rigmo('buka', 'uji_keluar_masuk');
  await S((S) => { S.project.aiStage.music = []; S.timeline.set({ editor: 'camera', mode: 'dope' }); S.commit(); S.seek(6); });
  await answer({ open: [join(root, 'dengus kuda.mp3')] });
  await page.getByRole('button', { name: '+ Audio' }).click();
  await page.getByText('From File…').click();
  await until((S) => S.sounds.length === 1);
  const before = await S((S) => S.sounds[0].track);
  ok(before.url === 'media/dengus-kuda.mp3' && before.f0 === 6 && before.f1 > 15, `suara ditaruh di playhead: ${JSON.stringify(before)}`);
  const bar = await page.locator('section[aria-label="Timeline"] [title^="dengus-kuda"]').boundingBox(), per = await page.evaluate(() => (document.querySelector('section[aria-label="Timeline"]').clientWidth - 232) / window.rigmo.session.timeline.view.span);
  await S((S) => S.timeline.set({ magnet: false }));
  await page.mouse.move(bar.x + 1.5, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + 1.5 + per * 3, bar.y + bar.height / 2, { steps: 4 });
  await page.mouse.up();
  const cut = await S((S) => S.sounds[0].track);
  ok(cut.f0 === 9 && cut.f1 === before.f1 && Math.abs(cut.offset - 3 / 24) < 1e-6, `tepi kiri memotong awal rekamannya: ${JSON.stringify(cut)}`);

  /* Grafis dan pemeran sebagai file. */
  await S((S) => { S.seek(0); S.addMotionClip('lokasi', false, 2, { judul: 'Tempat Uji' }); });
  await answer({ save: join(root, 'grafis.rigmo') });
  await page.locator('aside').getByRole('button', { name: 'Export', exact: true }).click();
  await until((S) => S.sceneRecResult?.text.startsWith('Graphic saved'));
  await S((S) => S.deleteMotionClip(S.motionClips[0].id));
  await answer({ open: [join(root, 'grafis.rigmo')] });
  await page.keyboard.press('Control+o');
  await until((S) => S.motionClips.length === 1);
  ok(await S((S) => S.motionClips[0].data.judul === 'Tempat Uji'), 'grafis masuk lagi dengan isinya');

  /* Render ke tempat pilihan, dengan pengode bawaan. Lalu sekali lagi seandainya pengode itu tidak bisa dijalankan. */
  const render = async (name, from, to, ...more) => {
    const said = await rigmo('render', `--keluar=hasil/${name}.mp4`, '--ukuran=360', `--dari=${from}`, `--sampai=${to}`, ...more).catch((e) => { throw new Error(e.stderr || e.message); });
    const film = join(root, 'hasil', `${name}.mp4`), how = await page.evaluate(() => {
      const { session, stage: { renderJob: job } } = window.rigmo;
      return [new job.constructor(session, job.opts).drawSize().w, !!job.encoder];
    }), at = [];
    ok(said.includes(`${to - from} frame tersimpan`) && existsSync(film), `rigmo render: ${name}`);
    const input = new Input({ source: new FilePathSource(film), formats: ALL_FORMATS }), v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
    for await (const p of new EncodedPacketSink(v).packets()) at.push(Math.round(p.timestamp * 24 * 100) / 100);
    assert.deepEqual(at.sort((x, y) => x - y), Array.from({ length: to - from }, (_, i) => i), 'tiap gambar tepat di waktunya');
    ok((await v.getDisplayWidth?.() ?? v.displayWidth) === 640, 'ukuran gambarnya');
    ok(Math.abs((await a.computeDuration()) - (to - from) / 24) < 0.1, `suara sepanjang gambarnya: ${await a.computeDuration()}`);
    input.dispose();
    ok(readdirSync(join(root, 'rigmo-data', 'render')).length === 0, 'bahannya dibereskan');
    return [film, ...how];
  };
  const [film, wide, browser] = await render('film uji', 2, 14);
  ok(wide === 1280 && !browser, 'digambar lebih besar lalu dikecilkan, dikodekan pengode bawaan');
  if (process.env.FILM) copyFileSync(film, process.env.FILM);
  await app.evaluate(() => void (process.env.RIGMO_FFMPEG = 'tidak-ada'));
  const [, plain, spare] = await render('cadangan', 2, 8, '--cepat');
  ok(plain === 640 && spare, 'tanpa pengode bawaan tetap bisa merender');
  assert.deepEqual(errors, []);
  await quit(app);
  console.log(`standalone ok: ${n} pemeriksaan`);
} finally {
  await app.close().catch(() => {});
  clean();
}
