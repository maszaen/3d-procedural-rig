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
  await page.getByRole('button', { name: 'Fly', exact: true }).click();
  await page.getByRole('button', { name: 'Fly', exact: true }).click();
  await key('Space');
  ok(await S((S) => S.playing && !S.spectatorPositioning), 'Spasi sesudah klik tombol tidak menekan tombolnya');
  await key('Space');
  await key('F1');
  ok(await page.getByRole('dialog', { name: 'Keyboard Shortcuts' }).isVisible(), 'F1 membuka daftar pintasan');
  await key('Escape');
  ok(!(await page.getByRole('dialog', { name: 'Keyboard Shortcuts' }).isVisible()), 'Esc menutupnya');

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
  const ruler = page.locator('section[aria-label="Timeline"] [title^="Drag to move the playhead"]'), rail = await ruler.boundingBox();
  await page.mouse.move(rail.x + 68, rail.y + 22);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) await page.mouse.move(rail.x + 68 + i * 17, rail.y + 22);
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

  /* area kerja: pegangannya di luar rentang, jadi menggeser playhead ke frame 0 tidak pernah ikut memegangnya */
  const work = () => S((S) => [...S.project.workArea]), edge = (side) => page.locator(`[data-work-edge="${side}"]`);
  const zero = rail.x + (await S((S) => S.timeline.view.x(0))) * rail.width;
  await S((S) => S.seek(100));
  await drag([zero + 120, rail.y + 5], [zero + 1, rail.y + 5]);
  ok((await frame()) === 0 && (await work()).join() === '0,240', `playhead diseret ke frame 0 lewat jalur area kerja: ${await frame()}, area ${await work()}`);
  await drag([zero + 1, rail.y + 5], [zero + 150, rail.y + 5]);
  ok((await frame()) > 10 && (await work()).join() === '0,240', 'menekan tepat di frame 0 memindah playhead, bukan area kerja');
  const first = await edge('start').boundingBox(), last = await edge('end').boundingBox();
  ok(first.x + first.width <= zero + 1 && last.x >= rail.x + (await S((S) => S.timeline.view.x(240))) * rail.width - 1, 'kedua pegangan area kerja di luar rentangnya');
  await S((S) => S.timeline.set({ magnet: false }));
  await drag(await mid(edge('start')), [(await mid(edge('start')))[0] + 200, rail.y + 5]);
  ok((await work())[0] > 20 && (await work())[1] === 240, `pegangan awal menggeser awal area kerja (${await work()})`);
  await S((S) => S.setWorkArea(0, 240));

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
  await page.getByTitle('Show only this channel').filter({ hasText: 'Position X' }).click();
  await page.waitForTimeout(120);
  const pts = lane.locator('svg g[data-graph-key]'), curve = () => S((S) => Array.from({ length: 101 }, (_, i) => S.evalCameraAt(S.selectedCamera.id, 20 + i).rawEye).flat());
  const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  ok((await pts.count()) === 2, 'satu kurva, dua titik');
  const p1 = await mid(pts.nth(1)), was = (await eyes())[1];
  await drag(p1, [p1[0], p1[1] + 40]);
  const now = (await eyes())[1];
  ok(now[1] < was[1] - 0.2 && now[0] === was[0] && now[2] === was[2], `titik turun, waktunya tetap (${was[1]} ke ${now[1]})`);
  const handle = lane.locator('svg [data-handle="in"] circle'), squares = lane.locator('svg [data-handle]'), h = await mid(handle);
  await drag(h, [h[0] - 40, h[1] - 30]);
  ok(await S((S) => S.selectedCamera.transformKeys[0].chCurves?.px?.preset === 'custom'), 'gagang membentuk kurva kanal itu saja');

  /* calon titik muncul di dekat garis, klik menambah key tanpa mengubah bentuk kurvanya */
  const shape = await curve(), p0 = await mid(pts.nth(0)), p2 = await mid(pts.nth(1)), seen = lane.locator('svg [data-ghost]');
  const on = async (f) => { const y = await S((S, _e, f) => S.evalCameraAt(S.selectedCamera.id, f).rawEye[0], f), [x0, x1] = await S((S) => S.selectedCamera.transformKeys.filter((_, i, all) => !i || i === all.length - 1).map((k) => k.eye[0])); return [p0[0] + ((p2[0] - p0[0]) * (f - 20)) / 100, p0[1] + ((p2[1] - p0[1]) * (y - x0)) / (x1 - x0)]; };
  const spot = await on(60);
  await page.mouse.move(spot[0], spot[1] - 60);
  ok(!(await seen.isVisible()), 'jauh dari garis: tidak ada calon titik');
  await page.mouse.move(spot[0], spot[1] + 4);
  ok(await seen.isVisible(), 'dekat garis: calon titik muncul');
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await eyes()).length === 3 && (await eyes())[1][0] === 60, `klik menambah key di frame ${(await eyes()).map((k) => k[0])}`);
  ok(apart(shape, await curve()) < 2e-3, `bentuk kurvanya tetap (beda ${apart(shape, await curve())})`);
  ok((await squares.count()) === 2 && (await S((S) => S.timeline.points.length)) === 1, 'titik baru langsung terpilih dengan dua gagang');
  await key('Control+z');
  ok((await eyes()).length === 2 && apart(shape, await curve()) < 1e-9, 'sekali Ctrl+Z membuang titik barunya');

  /* ditekan dan langsung diseret: titiknya jadi dan ikut kursor, sekali undo juga */
  const drop = await on(80);
  await drag(drop, [drop[0], drop[1] - 35]);
  const grown = await eyes();
  ok(grown.length === 3 && grown[1][0] === 80 && grown[1][1] > shape[60 * 3] + 0.1, `langsung diseret: key di frame ${grown[1]?.[0]} naik ke ${grown[1]?.[1]}`);
  await key('Control+z');
  ok((await eyes()).length === 2, 'sekali Ctrl+Z membatalkan titik dan seretannya');

  /* gagang: klik mengisi kotaknya, Del menghapus gagangnya saja */
  await page.mouse.click(...(await on(70)));
  await page.waitForTimeout(80);
  await lane.locator('svg [data-handle="out"] circle').click();
  ok((await lane.locator('svg [data-handle="out"][data-on] rect').getAttribute('fill')) === '#FFAF29', 'gagang yang diklik kotaknya terisi');
  await key('Delete');
  ok((await eyes()).length === 3 && (await squares.count()) === 1, 'Del menghapus gagangnya, titiknya tetap');
  await lane.locator('svg [data-handle="in"] circle').click();
  await key('Escape');
  ok((await S((S) => !S.timeline.handle && S.timeline.points.length)) === 1, 'Esc melepas gagang dulu');
  await pts.nth(1).click({ button: 'right' });
  await page.getByRole('button', { name: 'Restore Handles' }).click();
  await page.waitForTimeout(80);
  ok((await squares.count()) === 2, 'gagang yang dihapus bisa dikembalikan');
  await key('Delete');
  ok((await eyes()).length === 2, 'Del menghapus titik');
  const q = await on(100);
  await page.mouse.dblclick(q[0], q[1] - 50);
  await page.waitForTimeout(80);
  ok((await eyes()).length === 3, 'klik ganda di tempat kosong menambah titik di nilai itu');
  await key('Delete');
  ok((await eyes()).length === 2, 'dan bisa dihapus lagi');

  /* rekam key: selama slider dipegang tidak ada yang disimpan dan halaman tidak digambar ulang */
  await page.locator('nav[aria-label="Properties tabs"] button[title^="Lens"]').click();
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
  ok(header.includes('Frame 150') && header.includes('updates the existing key'), `status rekam ikut: ${header}`);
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
  await page.getByRole('button', { name: 'Film Noir' }).click();
  await page.waitForTimeout(80);
  ok((await S((S) => S.look.data.clips?.length)) === 1, 'klip filter terpasang');
  ok((await S((S) => S.look.at(120).saturation)) < 0.05, 'filter berlaku di tengah klip');
  await key('Delete');
  ok(!(await S((S) => S.look.data.clips?.length)), 'Del menghapus klip');

  /* klip: bergeser persis sejauh kursor, berapa kali pun mouse mengabarkan gerakannya */
  await S((S) => { S.timeline.open('camera', 'dope'); S.timeline.set({ magnet: false }); S.timeline.view.fit(); S.seek(20); });
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: '+ Graphic' }).click();
  await page.getByRole('button', { name: 'Title Card' }).click();
  await page.waitForTimeout(200);
  const film = () => S((S) => S.project.duration), total = await film();
  const follows = async (name, bar, read, grip, px, limit) => {
    const b = await bar.boundingBox(), y = b.y + b.height / 2, x = grip === 'end' ? b.x + b.width - 2 : grip === 'start' ? b.x + 2 : b.x + b.width / 2;
    const was = await S(read), perPx = (await S((S) => S.timeline.view.span)) / (await ruler.boundingBox()).width;
    await drag([x, y], [x + px, y]);
    const now = await S(read), want = limit ?? Math.round(px * perPx), got = grip === 'end' ? now[1] - was[1] : now[0] - was[0];
    ok(Math.abs(got - want) <= 1, `${name} ditarik ${px} piksel: harusnya ${want} frame, jadinya ${got}`);
    ok(grip !== 'move' || now[1] - now[0] === was[1] - was[0], `${name}: panjangnya tetap`);
  };
  const card = page.locator('section [title^="Title Card"]'), filter = page.locator('section [title*="Drag: move. Edges: duration"]');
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

  /* popup: semua terlihat utuh, menutup saat klik di luar, dan klik itu tetap sampai ke tombol yang diklik */
  await S((S) => { S.timeline.open('camera', 'dope'); S.timeline.view.fit(); S.seek(60); });
  await page.waitForTimeout(150);
  const pop = page.locator('[data-popup]'), quietSpot = [(await page.locator('.app-bar').boundingBox()).width / 2, 15];
  const whole = () => page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-popup]')], box = all[all.length - 1], r = box.getBoundingClientRect(), bad = [];
    for (let i = 1; i < 6; i++) for (let j = 1; j < 8; j++) {
      const x = r.left + (r.width * i) / 6, y = r.top + (r.height * j) / 8;
      if (document.elementFromPoint(x, y)?.closest('[data-popup]') !== box) bad.push([Math.round(x), Math.round(y)]);
    }
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push('keluar jendela');
    return bad;
  });
  const T = page.locator('section[aria-label="Timeline"]'), bar = page.locator('.app-bar'), named = (at, name) => at.getByRole('button', { name, exact: true }).first();
  const popups = [
    ...['file', 'edit', 'view', 'add', 'window'].map((m) => [`menu ${m}`, page.locator(`[data-menu="${m}"]`)]),
    ['ruang kerja', named(bar, 'Studio')], ['Project', page.locator('[data-pbar="project"]')], ['Scene', page.locator('[data-pbar="scene"]')],
    ['kecepatan terbang', page.locator('button[title^="Spectator speed"]')], ['suasana', page.locator('button[title^="Scene mood"]')],
    ['timeline View', named(T, 'View')], ['timeline Key', named(T, 'Key')], ['+ Graphic', named(T, '+ Graphic')], ['+ Audio', named(T, '+ Audio')],
    ['Record', page.locator('[data-scene-rec="main"]')], ['opsi Record', page.locator('[data-scene-rec="options"]')],
    ['easing', T.locator('[title^="Curve:"]').first()], ['menu key', T.locator('[data-key*="transform"]').first(), 'right'],
  ];
  // Peta yang sedang dimuat menutupi viewport, tidak menutupi menu.
  await S((_S, e) => { e.mapLoad = { ...e.mapLoad, active: true, progress: 0.5, step: 'x' }; });
  await page.getByText('Loading map').waitFor();
  const covered = [], stuck = [];
  for (const [name, at, button = 'left'] of popups) {
    await at.click({ button });
    await page.waitForTimeout(50);
    if (!(await pop.count())) { stuck.push(`${name} tidak terbuka`); continue; }
    if ((await whole()).length) covered.push(`${name} ${JSON.stringify(await whole())}`);
    await page.mouse.click(...quietSpot);
    await page.waitForTimeout(40);
    if (await pop.count()) stuck.push(name);
  }
  await S((_S, e) => { e.mapLoad = { ...e.mapLoad, active: false }; });
  const props = page.locator('nav[aria-label="Properties tabs"] button');
  let picks = 0;
  for (let i = 0; i < (await props.count()); i++) {
    await props.nth(i).click();
    await page.waitForTimeout(60);
    const list = page.locator('aside [data-bl-select] > button:enabled');
    for (let k = 0; k < Math.min(4, await list.count()); k++) {
      await list.nth(k).click();
      await page.waitForTimeout(40);
      if ((await pop.count()) !== 1 || (await whole()).length) covered.push(`tab ${i} pilihan ${k} ${JSON.stringify(await whole())}`);
      await page.mouse.click(...quietSpot);
      await page.waitForTimeout(30);
      if (await pop.count()) stuck.push(`tab ${i} pilihan ${k}`);
      picks++;
    }
  }
  ok(!covered.length, `popup yang ketutupan: ${covered}`);
  ok(!stuck.length && picks > 5, `popup yang tidak menutup dari luar: ${stuck} (${picks} pilihan di panel dicoba)`);
  await T.locator('[title^="Curve:"]').first().click();
  ok(await page.locator('[data-ease-popup]').isVisible(), 'pilihan easing terbuka');
  const magnet = await S((S) => S.timeline.magnet);
  await T.getByRole('button', { name: /^Snapping/ }).click();
  ok((await S((S) => S.timeline.magnet)) !== magnet && !(await pop.count()), 'klik tombol lain menutup popup dan tombolnya langsung bekerja');
  await T.locator('[title^="Curve:"]').first().click();
  const [bx, by] = await mid(T.locator('[data-blank]').nth(1));
  const stay = await frame();
  await page.mouse.click(bx + 400, by);
  ok(!(await pop.count()) && (await frame()) === stay, 'klik di tempat kosong hanya menutup popup, playhead tidak pindah');
  await named(T, 'View').click();
  await key('Escape');
  ok(!(await pop.count()), 'Esc menutup popup');

  /* lensa sampai 400 mm, di slider, Graph Editor, dan sudut pandangnya */
  await S((S) => { S.setAutoKey(true); S.seek(60); S.updateCameraLens(S.selectedCamera.id, { focal: 999 }); });
  ok(await S((S) => S.evalCameraAt(S.selectedCamera.id, 60).focal === 400 && S.timeline.source().channels.find((c) => c.id === 'focal').max === 400), 'panjang lensa berhenti di 400 mm');
  await page.locator('nav[aria-label="Properties tabs"] button[title^="Lens"]').click();
  ok((await page.locator('[data-prop="Focal Length"] [role="spinbutton"]').getAttribute('aria-valuemax')) === '400', 'slider lensa sampai 400 mm');
  await S((S) => S.setAutoKey(false));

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
