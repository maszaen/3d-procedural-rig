/** Aplikasi desktop sungguhan untuk uji, datanya di folder sementara. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import electron from 'electron';
import { _electron } from 'playwright-core';
import { prepare } from '../desktop/prepare.mjs';

const linux = process.platform === 'linux';
if (linux && !process.env.DISPLAY) process.exit(spawnSync('xvfb-run', ['-a', '-s', '-screen 0 1600x1000x24', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 1);

/** Folder kerja, seperti yang dipilih user. */
export const root = mkdtempSync(join(tmpdir(), 'rigmo-desktop-'));
const home = mkdtempSync(join(tmpdir(), 'rigmo-user-'));
process.env.RIGMO_ROOT = root;
/** Berkas aplikasi hasil `npm run installer -- --folder`. Kosong = dari kode sumber. */
export const installed = process.env.RIGMO_TERPASANG;
const { main, env } = installed ? {} : await prepare();
export async function start() {
  const args = [`--user-data-dir=${home}`, ...(linux ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])];
  const { RIGMO_ROOT: _, ...plain } = process.env;
  // Yang terpasang membaca folder kerjanya dari pengaturan, seperti setelah user memilihnya.
  if (installed) writeFileSync(join(home, 'pengaturan.json'), JSON.stringify({ root }));
  const app = await _electron.launch(installed ? { executablePath: installed, args, env: plain, timeout: 60000 } : { executablePath: electron, args: [...args, main], env, timeout: 60000 });
  const page = await app.firstWindow(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForFunction(() => window.rigmo && !window.rigmo.engine.mapLoad.active, null, { timeout: 120000 });
  await page.evaluate(() => window.rigmo.session.ready);
  return { app, page, errors };
}
export async function quit(app) {
  const closed = app.waitForEvent('close', { timeout: 30000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await closed;
}
export const clean = () => [root, home].forEach((d) => rmSync(d, { recursive: true, force: true }));
