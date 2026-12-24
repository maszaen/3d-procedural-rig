/**
 * Skrip project: kode yang hanya dipakai satu film, di `projects/<project>/skrip/index.ts`. Disusun di sini saat
 * project-nya dibuka, jadi mengubahnya tidak perlu membangun ulang aplikasi. `rigmo/...` dan `three` tidak ikut
 * disusun: halaman memberikan mesin yang sedang berjalan (src/studio/scripts.ts).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BuildFailure } from 'esbuild';
import { safeId } from './projectStore';

export interface Bundle {
  code?: string;
  /** Bagian mesin yang dipakai skrip ini. */
  uses?: string[];
  error?: string;
}

/** Susun satu berkas TypeScript beserta yang diimpornya. */
export async function bundleScript(root: string, entry: string): Promise<Bundle> {
  // Di aplikasi yang terpasang, esbuild ada di folder aplikasinya (desktop/main.ts).
  const { build } = (await import(process.env.RIGMO_ESBUILD ?? 'esbuild')) as typeof import('esbuild');
  try {
    const { outputFiles, metafile } = await build({
      entryPoints: [entry], absWorkingDir: root, bundle: true, write: false, metafile: true, format: 'cjs', platform: 'browser', target: 'es2022', sourcemap: 'inline', logLevel: 'silent',
      external: ['rigmo/*', 'three', 'three/*'], tsconfigRaw: '{}', outfile: 'skrip.js', loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.glb': 'dataurl' },
    });
    return { code: outputFiles[0].text, uses: [...new Set(Object.values(metafile.outputs).flatMap((o) => o.imports).filter((i) => i.external).map((i) => i.path))] };
  } catch (e) {
    const { errors } = e as BuildFailure;
    return { error: errors?.map((x) => `${x.text}${x.location ? ` (${x.location.file}:${x.location.line})` : ''}`).join('\n') ?? String(e) };
  }
}

/** Kosong kalau project-nya tidak punya skrip. */
export async function projectScript(root: string, id: string): Promise<Bundle> {
  const entry = path.join(root, 'projects', id, 'skrip', 'index.ts');
  return safeId(id) && fs.existsSync(entry) ? bundleScript(root, entry) : {};
}
