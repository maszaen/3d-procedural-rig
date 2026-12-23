/** Bundel berkas TypeScript supaya jalan di Node. Halaman dan kanvas ditiru kosong (test-dom.js), jadi modul 3D bisa
 *  dipakai untuk menghitung. Dipakai test.mjs dan run.mjs. */
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

/** Folder sementara di dalam node_modules, supaya paket yang tidak dibundel tetap ketemu. */
export function tempDir() {
  const home = join(process.cwd(), 'node_modules', '.cache');
  mkdirSync(home, { recursive: true });
  return mkdtempSync(join(home, 'rigmo-'));
}

export const bundle = (entry, outfile) =>
  build({
    entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent',
    inject: ['scripts/test-dom.js'],
    external: ['typescript'],
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
