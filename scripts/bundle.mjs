/** Bundel berkas TypeScript supaya jalan di Node. Halaman dan kanvas ditiru kosong (test-dom.js), jadi modul 3D bisa
 *  dipakai untuk menghitung. Dipakai test.mjs dan run.mjs. */
import { build } from 'esbuild';

export const bundle = (entry, outfile) =>
  build({
    entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent',
    inject: ['scripts/test-dom.js'],
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
