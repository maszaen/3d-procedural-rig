/** Jalankan satu berkas TypeScript project ini di Node:
 *    npm run ts -- scripts/ukur-langkah.ts [argumen] */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundle } from './bundle.mjs';

const [file, ...args] = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), 'rigmo-ts-'));
if (!file) throw new Error('npm run ts -- <berkas.ts> [argumen]');
let code = 1;
try {
  const out = join(dir, 'jalan.mjs');
  await bundle(file, out);
  code = spawnSync(process.execPath, ['--no-deprecation', out, ...args], { stdio: 'inherit' }).status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(code);
