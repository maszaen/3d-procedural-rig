/** Aplikasi Rigmo di browser tersembunyi, untuk uji dan skrip. Menyalakan server sendiri dan tidak pernah menulis ke
 *  folder project: semua permintaan selain membaca dijawab palsu.
 *  Memakai Chromium Playwright bila ada, selain itu Chrome atau Edge yang terpasang. */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

process.env.RIGMO_QUIET = '1';

async function launch() {
  // Server tanpa kartu grafis menggambar lewat prosesor.
  const args = process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, args });
    } catch {
      // coba berikutnya
    }
  }
  throw new Error('Tidak ada Chrome, Edge, atau Chromium yang bisa dibuka');
}

/** Server dan browser yang dipakai bersama oleh beberapa aplikasi: `openApp({ host })`. */
export async function openHost() {
  // Tanpa pemantau berkas: mengubah kode selagi render panjang berjalan tidak memuat ulang halamannya.
  const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const browser = await launch();
  const close = async () => {
    await browser.close();
    await server.close();
  };
  return { browser, url: server.resolvedUrls.local[0], close };
}

/** `scale: 2` untuk foto yang dilihat orang. */
export async function openApp({ width = 1500, height = 950, scale = 1, host } = {}) {
  const own = host ?? (await openHost()), page = await own.browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale }), errors = [];
  const close = () => (host ? page.close() : own.close());
  page.on('pageerror', (e) => errors.push(e.message));
  // Kabar file berubah dibiarkan menunggu: project yang diedit selagi render berjalan tidak memuat ulang skripnya di tengah jalan.
  await page.route((u) => u.pathname.startsWith('/__rigmo'), (r) => (r.request().url().includes('/__rigmo_news') ? undefined : r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' })));
  try {
    await page.goto(own.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.rigmo && !window.rigmo.engine.mapLoad.active, null, { timeout: 120000 });
    await page.evaluate(() => window.rigmo.session.ready);
  } catch (e) {
    await close();
    throw e;
  }
  return { page, errors, close };
}
