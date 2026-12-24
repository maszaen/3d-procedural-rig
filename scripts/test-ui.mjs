/**
 * Uji layar sungguhan: pintasan, timeline, Graph Editor, dan Look di browser. Menyalakan server sendiri, tidak
 * menulis apa pun ke folder project.
 *   npm run test:ui
 */
import assert from 'node:assert/strict';
import { openApp } from './app.mjs';

const { page, errors, close } = await openApp();
page.on('dialog', (d) => d.accept());
let n = 0;
const ok = (value, text) => {
  assert.ok(value, text);
  n++;
};
const S = (fn, arg) => page.evaluate(([f, a]) => new Function('S', 'e', 'a', `return (${f})(S, e, a)`)(window.rigmo.session, window.rigmo.engine, a), [fn.toString(), arg]);
const key = async (k) => {
  await page.keyboard.press(k);
  await page.waitForTimeout(60);
};
const drag = async (from, to, mods = []) => {
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6);
  await page.mouse.up();
  for (const m of mods) await page.keyboard.up(m);
  await page.waitForTimeout(80);
};
const mid = async (l) => {
  const b = await l.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
try {
  await S(async (S, e) => {
    await S.ready;
    await S.newProject('Uji layar', 'parkour');
    S.setStudioMode('animate');
    S.setViewMode('viewfinder', false);
    S.timeline.open('camera', 'dope');
    for (let i = 0; i < 200 && (e.mapLoad.active || e.activeMapSpec?.id !== S.map.id); i++) await new Promise((r) => setTimeout(r, 50));
    S.seek(20);
    S.updateCameraTransform(S.selectedCamera.id, { eye: [0, 2, 10] }, { forceKey: true });
    S.seek(120);
    S.updateCameraTransform(S.selectedCamera.id, { eye: [4, 3, 6] }, { forceKey: true });
    S.seek(60);
  });
  await page.waitForTimeout(500);
  const frame = () => S((S) => S.frame), eyes = () => S((S) => S.selectedCamera.transformKeys.map((k) => [k.frame, ...k.eye]));
  // Gambar 3D lambat di mesin uji. Yang diuji di sini layarnya, jadi hentikan dulu.
  await S((_S, e) => { cancelAnimationFrame(e.raf); e.loop = () => {}; });

  /* pintasan */
  await key('ArrowRight');
  ok((await frame()) === 61, 'panah kanan maju satu frame');
  await key('Shift+ArrowLeft');
  ok((await frame()) === 51, 'Shift+panah mundur 10 frame');
  await key('k');
  ok((await frame()) === 120, 'K ke key berikutnya');
  await key('End');
  ok((await frame()) === 240, 'End ke akhir');
  await key('Home');
  ok((await frame()) === 0, 'Home ke awal');
  await key('v');
  ok(await S((S) => S.spectatorPositioning), 'V menyalakan Terbang');
  await key('Space');
  ok(await S((S) => S.playing), 'Spasi memutar walau sedang terbang');
  await key('Space');
  ok(!(await S((S) => S.playing)), 'Spasi menjeda');
  await page.keyboard.down('e');
  ok(await S((_S, e) => e.held.has('e')), 'E menaikkan kamera');
  await page.keyboard.up('e');
  await key('v');
  await page.getByRole('button', { name: 'Terbang', exact: true }).click();
  await page.getByRole('button', { name: 'Terbang', exact: true }).click();
  await key('Space');
  ok(await S((S) => S.playing && !S.spectatorPositioning), 'Spasi sesudah klik tombol tidak menekan tombolnya');
  await key('Space');
  await key('F1');
  ok(await page.getByRole('dialog', { name: 'Daftar pintasan' }).isVisible(), 'F1 membuka daftar pintasan');
  await key('Escape');
  ok(!(await page.getByRole('dialog', { name: 'Daftar pintasan' }).isVisible()), 'Esc menutupnya');

  /* zoom dan geser waktu */
  const lane = page.locator('section[aria-label="Timeline"]'), box = await lane.boundingBox();
  const at = [box.x + 232 + 700, box.y + 120], under = () => S((S, _e, x) => S.timeline.view.f0 + ((x - 232) / (document.querySelector('section[aria-label="Timeline"]').clientWidth - 232)) * S.timeline.view.span, at[0] - box.x);
  await page.mouse.move(...at);
  const before = await under(), wide = await page.evaluate(() => innerWidth);
  const roll = async (hold, dy, times = 1) => {
    if (hold) await page.keyboard.down(hold);
    for (let i = 0; i < times; i++) await page.mouse.wheel(0, dy);
    if (hold) await page.keyboard.up(hold);
    await page.waitForTimeout(100);
  };
  await roll('Alt', -120, 4);
  ok(Math.abs((await under()) - before) < 1.5, 'Alt+scroll memperbesar tepat di kursor');
  ok((await S((S) => S.timeline.view.zoom)) > 2, 'timeline membesar');
  ok((await page.evaluate(() => innerWidth)) === wide, 'halaman browser tidak ikut membesar');
  const f0 = await S((S) => S.timeline.view.f0);
  const span = await S((S) => S.timeline.view.span);
  await roll('Shift', -200);
  ok((await S((S) => S.timeline.view.f0)) < f0 && Math.abs((await S((S) => S.timeline.view.span)) - span) < 1e-6, 'Shift+scroll menggeser ke samping tanpa memperbesar');
  await page.waitForTimeout(1400);
  await roll('Shift', 120, 2);
  ok(await page.evaluate(() => window.rigmo.stage.resting(performance.now())), 'menggeser timeline tidak menggambar ulang viewport 3D');
  const near = await under();
  await roll('Alt', -120, 24);
  ok((await S((S) => S.timeline.view.span)) === 3, 'bisa sedekat tiga frame');
  ok(Math.abs((await under()) - near) < 0.2 && (await page.locator('[data-frame-grid]').count()) === 1, 'titiknya tetap di kursor dan garis tiap frame terlihat');
  await key('Shift+z');
  ok(await S((S) => S.timeline.view.isWhole), 'Shift+Z menampilkan semua');

  /* Selama digeser hanya sebagian layar yang disegarkan. Sesudahnya tidak boleh ada yang tertinggal. */
  const words = () => page.evaluate(() => [...document.querySelectorAll('body *')].flatMap((e) => [e.title, e.value, ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data)]).filter((t) => t && !/FPS/.test(t)));
  await page.mouse.move(box.x + 300, box.y + 42);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) await page.mouse.move(box.x + 300 + i * 17, box.y + 42);
  await page.waitForTimeout(40);
  ok(await S((S) => [...document.querySelectorAll('[data-fr]')].every((e) => e.textContent === String(S.frame)) && S.frame > 0), 'nomor frame mengikuti playhead selama digeser');
  await page.waitForTimeout(260);
  const held = await words();
  await page.mouse.up();
  await page.waitForTimeout(260);
  const calm = await words();
  await S((S) => { S.editRev++; S.notify(); });
  await page.waitForTimeout(260);
  const full = await words(), missed = full.filter((t, i) => t !== calm[i]);
  ok(calm.length === full.length && !missed.length, `semua bagian layar ikut diperbarui: ${missed.slice(0, 3)}`);
  ok(held.join() === full.join(), 'panel juga sudah benar sebelum mouse dilepas');

  /* menyeret key */
  await S((S) => { S.timeline.set({ magnet: false }); S.clearSelectedKeys(); });
  const dots = page.locator('[data-key*="transform"]');
  ok((await dots.count()) === 2, 'dua key posisi terlihat');
  const px = (await S((S) => S.timeline.view.span)) / (box.width - 232 - 12);
  const a = await mid(dots.nth(1));
  await drag(a, [a[0] - 200, a[1]]);
  const moved = (await eyes())[1][0];
  ok(Math.abs(moved - (120 - 200 * px)) < 3, `key ikut diseret (${moved})`);
  await key('Control+z');
  ok((await eyes())[1][0] === 120, 'Ctrl+Z mengembalikannya');
  const l = await mid(dots.nth(0)), r = await mid(dots.nth(1));
  await drag([l[0] - 30, l[1] - 8], [r[0] + 30, r[1] + 8]);
  ok((await S((S) => S.selectedKeys.length)) === 2, 'kotak pilih menangkap dua key');
  await key('Control+c');
  await S((S) => S.seek(140));
  await key('Control+v');
  ok((await eyes()).length === 4, 'salin dan tempel dua key');
  await key('Delete');
  ok((await eyes()).length === 2, 'Del menghapus yang baru ditempel');
  await key('Control+a');
  await key('Escape');
  ok((await S((S) => S.selectedKeys.length)) === 0, 'Esc melepas pilihan');

  /* graph editor */
  await key('Tab');
  ok(await S((S) => S.timeline.mode === 'graph'), 'Tab membuka Graph Editor');
  await page.getByTitle('Tampilkan kanal ini saja').filter({ hasText: 'Posisi X' }).click();
  await page.waitForTimeout(120);
  const pts = lane.locator('svg g.cursor-grab');
  ok((await pts.count()) === 2, 'satu kurva, dua titik');
  const p1 = await mid(pts.nth(1)), was = (await eyes())[1];
  await drag(p1, [p1[0], p1[1] + 40]);
  const now = (await eyes())[1];
  ok(now[1] < was[1] - 0.2 && now[0] === was[0] && now[2] === was[2], `titik turun, waktunya tetap (${was[1]} ke ${now[1]})`);
  const handle = lane.locator('svg circle.cursor-grab').first();
  const h = await mid(handle);
  await drag(h, [h[0] - 40, h[1] - 30]);
  ok(await S((S) => S.selectedCamera.transformKeys[0].chCurves?.px?.preset === 'custom'), 'gagang membentuk kurva kanal itu saja');
  const q = [(l[0] + r[0]) / 2, p1[1] - 10];
  await page.mouse.dblclick(...q);
  await page.waitForTimeout(80);
  ok((await eyes()).length === 3, 'klik ganda menambah titik');
  await key('Delete');
  ok((await eyes()).length === 2, 'Del menghapus titik');

  /* rekam key: selama slider dipegang tidak ada yang disimpan dan halaman tidak digambar ulang */
  await page.locator('nav[aria-label="Tab properti"] button[title^="Lensa"]').click();
  await S((S) => {
    S.seek(150);
    S.setAutoKey(true);
    const save = S.persistDoc, list = S.projectList;
    window.sibuk = { simpan: 0, halaman: 0 };
    S.persistDoc = function (...a) { window.sibuk.simpan++; return save.apply(this, a); };
    S.projectList = function () { window.sibuk.halaman++; return list.call(this); };
  });
  await page.waitForTimeout(700);
  const busy = () => page.evaluate(() => ({ ...window.sibuk }));
  const hold = async () => {
    const field = page.locator('[data-prop="Aperture"] [data-bl-num]');
    await field.scrollIntoViewIfNeeded();
    const [x, y] = await mid(field);
    await page.mouse.move(x, y);
    await page.waitForTimeout(300);
    const before = await busy();
    await page.mouse.down();
    for (let i = 1; i <= 3; i++) {
      await page.mouse.move(x + i * 14, y, { steps: 3 });
      await page.waitForTimeout(420);
    }
    const during = await busy();
    return [during.simpan - before.simpan, during.halaman - before.halaman];
  };
  const optics = () => S((S) => S.selectedCamera.opticsKeys.map((k) => k.frame).join()), saved = () => page.evaluate(() => { const S = window.rigmo.session, f = JSON.parse(window.rigmo.exportJson()); return f.projects.find((p) => p.id === S.project.id).cinematography.cameras.find((c) => c.id === S.selectedCamera.id).opticsKeys.map((k) => k.frame).join(); });
  const start = (await busy()).simpan, quiet = await hold(), header = await page.locator('[data-header-status]').textContent();
  ok(quiet[0] === 0, `slider dipegang sambil berhenti: ${quiet[0]} kali simpan`);
  ok(quiet[1] === 0, `slider dipegang sambil berhenti: ${quiet[1]} kali seluruh halaman`);
  ok(header.includes('Frame 150') && header.includes('memperbarui key'), `status rekam ikut: ${header}`);
  await page.mouse.up();
  await page.waitForTimeout(700);
  const saves = (await busy()).simpan - start;
  ok(saves === 1, `dilepas: ${saves} kali simpan`);
  ok((await optics()) === '150' && (await saved()) === '150', `key tercatat dan tersimpan (${await optics()} / ${await saved()})`);

  /* rekam mati: hanya pratinjau, tidak ikut tersimpan */
  await S((S) => { S.setAutoKey(false); S.seek(170); });
  await hold();
  await page.mouse.up();
  await page.waitForTimeout(500);
  ok((await optics()) === '150,170' && (await saved()) === '150', `pratinjau tampil (${await optics()}) tapi tidak tersimpan (${await saved()})`);
  await S((S) => S.seek(180));
  ok((await optics()) === '150', 'playhead pindah: pratinjau dilepas');

  /* look */
  await key('3');
  await key('Tab');
  await S((S) => { S.seek(30); S.look.toggleKey('exposure'); S.seek(90); S.look.set('exposure', 2); });
  ok((await S((S) => S.look.keys('exposure').length)) === 2, 'slider yang punya key menulis key baru');
  await page.getByRole('button', { name: '+ Filter' }).click();
  await page.getByText('Hitam putih').click();
  await page.waitForTimeout(80);
  ok((await S((S) => S.look.data.clips?.length)) === 1, 'klip filter terpasang');
  ok((await S((S) => S.look.at(120).saturation)) < 0.05, 'filter berlaku di tengah klip');
  await key('Delete');
  ok(!(await S((S) => S.look.data.clips?.length)), 'Del menghapus klip');

  /* klip: bergeser persis sejauh kursor, berapa kali pun mouse mengabarkan gerakannya */
  await S((S) => { S.timeline.open('camera', 'dope'); S.timeline.set({ magnet: false }); S.timeline.view.fit(); S.seek(20); });
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: '+ Grafis' }).click();
  await page.getByText('Kartu judul').first().click();
  await page.waitForTimeout(200);
  const ruler = page.locator('section[aria-label="Timeline"] [title^="Seret untuk menggeser playhead"]');
  const film = () => S((S) => S.project.duration), total = await film();
  const follows = async (name, bar, read, grip, px, limit) => {
    const b = await bar.boundingBox(), y = b.y + b.height / 2, x = grip === 'end' ? b.x + b.width - 2 : grip === 'start' ? b.x + 2 : b.x + b.width / 2;
    const was = await S(read), perPx = (await S((S) => S.timeline.view.span)) / (await ruler.boundingBox()).width;
    await drag([x, y], [x + px, y]);
    const now = await S(read), want = limit ?? Math.round(px * perPx), got = grip === 'end' ? now[1] - was[1] : now[0] - was[0];
    ok(Math.abs(got - want) <= 1, `${name} ditarik ${px} piksel: harusnya ${want} frame, jadinya ${got}`);
    ok(grip !== 'move' || now[1] - now[0] === was[1] - was[0], `${name}: panjangnya tetap`);
  };
  const card = page.locator('section [title^="Kartu judul"]'), filter = page.locator('section [title*="Seret: geser. Tepi: durasi"]');
  const cardAt = (S) => [S.motionClips[0].f0, S.motionClips[0].f1], filterAt = (S) => [S.look.data.clips[0].f0, S.look.data.clips[0].f1];
  await follows('kartu judul', card, cardAt, 'move', 180);
  await follows('ujung kartu judul', card, cardAt, 'end', 90);
  await follows('awal kartu judul', card, cardAt, 'start', 60);
  const [, end] = await S(cardAt);
  await follows('kartu judul sampai akhir film', card, cardAt, 'move', 900, total - end);
  ok((await film()) === total, 'panjang film tidak berubah karena klip digeser');
  await S((S) => { S.timeline.open('look', 'dope'); S.look.addClip('senja', 60); });
  await page.waitForTimeout(150);
  await follows('filter', filter, filterAt, 'move', 150);
  await follows('ujung filter', filter, filterAt, 'end', -40);

  /* playtest */
  const open = () => page.locator('aside').count();
  await S((S) => S.setStudioMode('playtest'));
  await page.waitForTimeout(200);
  const panel = await open();
  await key('n');
  ok((await open()) === panel, 'N di Playtest tidak menutup panel');
  await key('p');
  ok((await open()) !== panel, 'P menutup panel');
  await page.keyboard.down('Control');
  ok(!(await S((_S, e) => e.held.has('brake'))), 'Ctrl tidak dipakai sebagai rem di browser');
  await page.keyboard.up('Control');
  assert.deepEqual(errors, [], 'galat di halaman');
  console.log(`layar ok: ${n} pemeriksaan`);
} catch (err) {
  await page.screenshot({ path: process.env.SHOT ?? 'node_modules/.cache/test-ui.png' }).catch(() => {});
  console.error(`gagal sesudah ${n} pemeriksaan:`, err.message, errors);
  process.exitCode = 1;
} finally {
  await close();
}
