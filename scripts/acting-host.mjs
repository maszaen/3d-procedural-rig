import { openHost } from './app.mjs';
import { readFileSync } from 'node:fs';

export async function actingHost(options) {
  const host = await openHost(),
    page = await host.browser.newPage({ viewport: { width: 800, height: 600 } }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/akting.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.route(
    (u) => u.pathname.startsWith('/__rigmo'),
    (r) => (r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }))
  );
  try {
    await page.goto(host.url + 'akting.html');
    await page.evaluate((a) => {
      window.want = a;
    }, options);
    await page.addScriptTag({ type: 'module', content: readFileSync(new URL('./akting-page.js', import.meta.url), 'utf8') });
    await page.waitForFunction(() => window.stage || window.stageError, null, { timeout: 180000 });
    const bad = await page.evaluate(() => window.stageError);
    if (bad) throw new Error(bad);
    return { host, page, errors };
  } catch (error) {
    await host.close();
    throw error;
  }
}
