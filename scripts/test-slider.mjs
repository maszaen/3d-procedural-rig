/** Menggeser SEMUA slider di aplikasi satu per satu: tidak liar, tetap berhenti di batasnya, dan setelah mentok berbalik
 *  arah langsung terasa. Hitungannya sendiri diuji `npm test scrub`.
 *    npm run test:slider               semua layar, lima aplikasi sekaligus
 *    LAYAR=Lensa,Look npm run ...      layar tertentu
 *    RINCI=1 npm run ...               tampilkan angkanya
 */
import { openApp, openHost } from './app.mjs';

const only = process.env.LAYAR?.split(','), bad = [], t0 = Date.now(), host = await openHost();
let total = 0;

/** Di halaman: seret setiap slider yang terlihat di dalam `root`, lalu kembalikan nilainya lewat Undo. */
const scrubAll = async (root) => {
  const S = window.rigmo.session, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fields = () => [...document.querySelectorAll(`${root} [data-bl-num]`)].filter((e) => e.offsetParent && !e.closest('.pointer-events-none'));
  const attr = (el, n) => (el.hasAttribute(n) ? Number(el.getAttribute(n)) : null);
  const label = (el) => [el.closest('[data-prop]')?.dataset.prop, el.ariaLabel].filter(Boolean).join(' ') || el.title || '?';
  const out = [], done = new Set();
  const drag = async (el, name) => {
    const r = el.getBoundingClientRect(), y = r.y + r.height / 2, steps = S.undoStack.length;
    let x = r.x + r.width / 2;
    const fire = (type, dx = 0) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: (x += dx), clientY: y, movementX: dx }));
    // Nomor frame di playhead ditulis langsung oleh Timeline, tanpa lewat React.
    const now = () => (el.querySelector('[data-fr]') ? S.frame : attr(el, 'aria-valuenow'));
    const a = { name, now: now(), min: attr(el, 'aria-valuemin'), max: attr(el, 'aria-valuemax') };
    // Mulai ke sisi yang masih punya ruang.
    a.dir = a.max !== null && a.now > (a.min + a.max) / 2 ? -1 : 1;
    fire('pointerdown');
    for (let k = 0; k < 12; k++) (fire('pointermove', a.dir * 6), await wait(8));
    await wait(30);
    a.near = now();
    // Jauh melewati batasnya, lalu berbalik sedikit demi sedikit. `turn` = piksel sampai nilainya ikut.
    for (let k = 0; k < 70; k++) (fire('pointermove', a.dir * 110), k % 8 === 7 && (await wait(8)));
    await wait(130);
    a.far = now();
    // Batas atasnya bisa ikut bergeser (slow-mo mengubah panjang film).
    a.top = attr(el, 'aria-valuemax');
    a.turn = null;
    for (let k = 1; k <= 12 && a.turn === null; k++) {
      fire('pointermove', -a.dir * 4);
      await wait(k < 3 ? 12 : 60);
      if (now() !== a.far) a.turn = k * 4;
    }
    a.back = now();
    fire('pointerup');
    a.undo = S.undoStack.length - steps;
    if (a.undo > 0) S.undo();
    for (let k = 0; k < 80 && a.undo > 0 && Math.abs(now() - a.now) > 1e-6; k++) await wait(20);
    a.home = now();
    a.gone = !el.isConnected;
    return a;
  };
  for (let i = 0; i < fields().length; i++) {
    const el = fields()[i], name = label(el);
    if (done.has(name)) continue;
    done.add(name);
    let a = await drag(el, name);
    if (a.gone) {
      // Panelnya disusun ulang di tengah jalan: coba sekali lagi di field yang baru.
      await wait(300);
      const again = fields().find((e) => label(e) === name);
      if (!again) continue;
      a = await drag(again, name);
    }
    out.push(a);
  }
  return out;
};

async function app(names, open, screens) {
  if (only && !names.some((n) => only.some((o) => n.startsWith(o)))) return;
  const { page, errors, close } = await openApp({ width: 1700, height: 1000, host });
  const clock = (what) => process.env.RINCI && console.error(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} dtk  ${names[0]}: ${what}`);
  clock('terbuka');
  page.setDefaultTimeout(20000);
  const S = (f, a) => page.evaluate(([src, a]) => new Function('S', 'a', `return (${src})(S, a)`)(window.rigmo.session, a), [f.toString(), a]);
  /** Bagian yang terlipat dibuka semua. */
  const unfold = () => page.evaluate(() => document.querySelectorAll('aside [aria-expanded="false"]:not([aria-haspopup])').forEach((b) => b.click()));
  const tab = async (title, nav = 'Properties tabs') => {
    await page.click(`nav[aria-label="${nav}"] button[title^="${title}"]`);
    await page.waitForTimeout(80);
    await unfold();
  };
  const screen = async (name, root, ready) => {
    if (only && !only.some((o) => name.startsWith(o))) return;
    await ready?.();
    await page.waitForTimeout(260);
    const found = await page.evaluate(([src, root]) => new Function('root', `return (${src})(root)`)(root), [scrubAll.toString(), root]);
    clock(`${name}, ${found.length} slider`);
    if (!found.length) bad.push(`${name} | tidak ada slider yang terlihat`);
    for (const a of found) {
      const say = (why) => bad.push(`${name} | ${why} | ${JSON.stringify(a)}`), range = a.max === null ? null : a.max - a.min;
      if (a.near === a.now && a.far === a.now) say('tidak bergerak');
      else if (a.turn === null || (a.far - a.back) * a.dir <= 0) say('berbalik arah tidak terasa');
      else if (a.turn > 8) say(`baru terasa setelah ${a.turn} piksel`);
      if (range > 12 && Math.abs(a.near - a.now) > range * 0.25) say('72 piksel terlalu jauh');
      if (range > 0 && (a.far < a.min - 1e-6 || a.far > Math.max(a.max, a.top) + 1e-6)) say('melewati batas');
      if (a.undo > 0 && Math.abs(a.home - a.now) > 1e-6) say('sekali Undo tidak mengembalikan nilainya');
      total++;
      if (process.env.RINCI) console.log(`${name.padEnd(11)} ${a.name.slice(0, 32).padEnd(33)}${[a.now, a.near, a.far, a.back].map((v) => String(+v?.toFixed(3)).padStart(10)).join('')}   balik ${a.turn} px   ${a.min ?? ''} .. ${a.max ?? ''}`);
    }
  };
  try {
    await S(async (S) => window.rigmo.engine.freeze(true));
    await S(open);
    await page.waitForTimeout(200);
    await screens({ page, S, screen, tab, unfold });
    bad.push(...errors.map((e) => `${names[0]} | galat | ${e}`));
  } catch (e) {
    bad.push(`${names[0]} | berhenti | ${e.message}`);
  } finally {
    await close();
  }
}

const film = async (S) => {
  await S.openDoc('w_pit_07');
  S.setStudioMode('animate');
  S.seek(290);
};
const mode = (S, page, m, nav) => async () => (await S((S, m) => S.setStudioMode(m), m), await page.waitForSelector(`nav[aria-label="${nav}"]`));
await Promise.all([
  app(['Posisi', 'Ikuti', 'Lensa'], film, async ({ S, screen, tab }) => {
    await screen('Posisi', 'aside', () => tab('Transform'));
    await screen('Ikuti', 'aside', async () => (await S((S) => S.setTrackAt(S.selectedCamera.id, { follow: 0.5, followActorId: 'world:sump', aim: 0.5, actorId: 'world:sump' })), await tab('Follow')));
    await screen('Lensa', 'aside', async () => (await S((S) => S.updateCameraOptics(S.selectedCamera.id, { autoFocus: false })), await tab('Lens')));
  }),
  app(['Kurva', 'Timeline', 'Kecepatan', 'Graph'], film, async ({ page, S, screen, tab }) => {
    // Sebelum Timeline: di sana timeline diperbesar sampai titiknya keluar layar.
    for (const ch of ['Position X', 'Pan', 'Aperture']) await screen(`Graph ${ch}`, 'section .w-\\[124px\\]', async () => {
      await S((S) => (S.selectTimelineItem(null), S.timeline.open('camera', 'graph')));
      await page.getByTitle('Show only this channel').filter({ hasText: ch }).click();
      await page.locator('section svg g.cursor-grab').first().click();
    });
    await screen('Timeline', 'section');
    await screen('Kecepatan', '[data-speed-panel]', () => page.click('button[title^="Spectator speed"]'));
    await screen('Kurva', 'aside', () => tab('Curves'));
  }),
  app(['Look', 'Output', 'Slow', 'Drone'], film, async ({ S, screen, tab }) => {
    await screen('Look', 'aside', () => tab('Look'));
    await screen('Slow', 'aside', async () => (await S((S) => (S.seek(290), S.addTimeWarpAtPlayhead())), await tab('Curves')));
    await screen('Output', 'aside', () => tab('Output'));
    // Orbit, supaya slidernya ikut tampil, dan satu klip untuk pengaturannya.
    await screen('Drone', 'aside', async () => {
      await S((S) => {
        const cam = S.addDroneCamera([0, 30, 0], [-10, 0, 0], 35);
        S.drone.place(cam.id, S.frame, Array.from({ length: 80 * 6 }, (_, i) => [Math.floor(i / 6) * 0.3, 30, 0, -10, 0, 5][i % 6]), 'uji');
        S.drone.set(cam.id, { assist: 'orbit' });
      });
      await tab('Drone');
    });
  }),
  app(['Grafis', 'Playtest', 'Kuda', 'Pose'], film, async ({ page, S, screen, tab, unfold }) => {
    await screen('Grafis', 'aside', async () => (await S((S) => S.selectTimelineItem({ kind: 'motion2d', clipId: S.motionClips[0].id })), await tab('Graphics')));
    await screen('Playtest', 'aside', mode(S, page, 'playtest', 'Playtest tabs'));
    await screen('Playtest gerak', 'aside', () => tab('Motion', 'Playtest tabs'));
    await screen('Kuda', 'aside', async () => (await mode(S, page, 'horselab', 'Horse Lab Tabs')(), await tab('Pose', 'Horse Lab Tabs')));
    await screen('Pose', 'aside', async () => (await S((S) => S.setStudioMode('jointlab')), await page.waitForTimeout(300), await page.click('aside nav button >> nth=1'), await unfold()));
  }),
  app(['Animasi', 'Pemeran', 'Rekam'], async (S) => {
    await S.newProject('Uji slider', 'parkour');
    S.setStudioMode('animate');
    S.spawnHuman('walt', { x: 0, z: 0, heading: 0 });
    S.selectAnimActor(S.project.aiStage.actors[0].id);
  }, async ({ page, S, screen, tab, unfold }) => {
    await screen('Animasi', 'aside', () => tab('Animation'));
    for (const t of ['Layer', 'Opsi']) await screen(`Animasi ${t}`, 'aside', async () => {
      if (t === 'Layer') await S((S) => S.addAnimLayer(S.animSel.actorId, 'Uji'));
      await page.locator('aside button', { hasText: new RegExp(`^${t === 'Opsi' ? 'Options' : t}`) }).first().click();
      await unfold();
    });
    await screen('Pemeran', 'aside', async () => {
      await tab('Cast');
      await page.locator('[data-cast-panel] button', { hasText: 'Duplicate' }).first().click();
      await page.locator('[data-cast-copy] input').press('Enter');
      await page.waitForTimeout(150);
    });
    await screen('Rekam', '[data-scene-rec-popup]', () => page.click('button[title^="Recording options"]'));
  }),
]);
await host.close();
if (bad.length) {
  console.error(`${bad.length} masalah di ${total} slider\n` + bad.join('\n'));
  process.exitCode = 1;
} else console.log(`slider ok: ${total} digeser sampai mentok lalu dibalik (${((Date.now() - t0) / 1000).toFixed(0)} dtk)`);
process.exit();
