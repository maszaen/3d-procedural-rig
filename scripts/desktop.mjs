/**
 * Aplikasi desktop.
 *   npm run desktop            dibangun ulang hanya bila kodenya berubah
 *   npm run desktop -- --dev   sambil mengedit kode, perubahan langsung terlihat
 * Pertama kali dijalankan, Electron mengunduh dirinya sendiri (sekitar 120 MB, sekali saja).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/* Paket berubah setelah `git pull`: dipasang sendiri. Daftar paketnya dikembalikan persis, supaya pull berikutnya tidak tertahan. */
const lock = readFileSync('package-lock.json'), mark = 'node_modules/.cache/rigmo-paket.json';
if (!existsSync(mark) || !readFileSync(mark).equals(lock)) {
  console.log('Memeriksa paket...');
  const { status } = spawnSync('npm install --no-audit --no-fund --loglevel=error', { stdio: 'inherit', shell: true });
  writeFileSync('package-lock.json', lock);
  if (status) process.exit(status);
  mkdirSync('node_modules/.cache', { recursive: true });
  writeFileSync(mark, lock);
}

const { prepare } = await import('../desktop/prepare.mjs');
const { main, env } = await prepare({ dev: process.argv.includes('--dev') });
const { default: electron } = await import('electron');
console.log('Membuka Rigmo...');
spawn(electron, [main], { stdio: 'inherit', env }).on('close', (code) => process.exit(code ?? 0));
