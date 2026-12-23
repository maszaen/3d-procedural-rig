/**
 * Jalankan uji:  npm test                semua
 *                npm test maps projects  yang disebut saja
 *                npm test maps -- --tulis  argumen untuk ujinya
 * Tiap uji dibundel lalu dijalankan di Node dengan tiruan kecil `document` (kanvas kosong), empat sekaligus.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const args = process.argv.slice(2), pass = args.filter((a) => a.startsWith('--')), want = args.filter((a) => !a.startsWith('--'));
const all = readdirSync('scripts').filter((f) => /^test-.*\.ts$/.test(f)).map((f) => f.slice(5, -3));
const names = want.length ? want : all;
const out = mkdtempSync(join(tmpdir(), 'rigmo-test-'));
let failed = 0;

async function run(name) {
  const file = join(out, `${name}.cjs`), t0 = Date.now();
  let text = '', code = 1;
  try {
    await build({ entryPoints: [`scripts/test-${name}.ts`], bundle: true, platform: 'node', outfile: file, logLevel: 'silent', inject: ['scripts/test-dom.js'] });
    code = await new Promise((done) => {
      const p = spawn(process.execPath, ['--no-deprecation', file, ...pass]);
      const add = (d) => (text += d);
      p.stdout.on('data', add);
      p.stderr.on('data', add);
      p.on('close', done);
    });
  } catch (error) {
    text += error.message;
  }
  const lines = text.split('\n').filter((l) => l.trim() && !l.startsWith('THREE.'));
  const bad = code !== 0 || lines.some((l) => /^\s*(GAGAL|FAIL)\b/.test(l));
  if (bad) failed++;
  console.log(`${bad ? 'GAGAL' : 'ok   '} ${name.padEnd(18)} ${((Date.now() - t0) / 1000).toFixed(1)} dtk`);
  if (bad || want.length) console.log(lines.slice(-40).map((l) => '      ' + l).join('\n'));
}

const queue = [...names];
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => {
  while (queue.length) await run(queue.shift());
}));
rmSync(out, { recursive: true, force: true });
console.log(failed ? `${failed} dari ${names.length} uji gagal` : `${names.length} uji lulus`);
process.exit(failed ? 1 : 0);
