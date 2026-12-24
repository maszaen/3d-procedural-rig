/**
 * Aplikasi desktop.
 *   npm run desktop            dibangun ulang hanya bila kodenya berubah
 *   npm run desktop -- --dev   sambil mengedit kode, perubahan langsung terlihat
 * Pertama kali dijalankan, Electron mengunduh dirinya sendiri (sekitar 120 MB, sekali saja).
 */
import { spawn } from 'node:child_process';
import { prepare } from '../desktop/prepare.mjs';

const { main, env } = await prepare({ dev: process.argv.includes('--dev') });
const { default: electron } = await import('electron');
console.log('Membuka Rigmo...');
spawn(electron, [main], { stdio: 'inherit', env }).on('close', (code) => process.exit(code ?? 0));
