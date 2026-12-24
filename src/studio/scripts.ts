/// <reference types="vite/client" />
/**
 * Menjalankan skrip project: kode khusus satu film di `projects/<project>/skrip/index.ts`. Skripnya disusun server saat
 * project dibuka (server/scripts.ts), jadi mengubahnya tidak perlu membangun ulang aplikasi. Mesin yang sedang berjalan
 * bisa diimpor sebagai `rigmo/<folder>/<berkas>`, misalnya `rigmo/studio/filmSets`.
 */
import * as THREE from 'three';
import type { Bundle } from '../../server/scripts';
import { forgetFilmSets } from './filmSets';
import type { RigmoSession } from './rigmoSession';

const parts = () => import.meta.glob(['../{assets,graphics,look,maps,sim,sound}/**/*.ts', './**/*.ts', '!**/*.d.ts']);
const loaded = new Map<string, unknown>([['three', THREE]]);

async function load(id: string) {
  if (loaded.has(id)) return;
  const at = id.replace(/^rigmo\//, ''), part = parts()[at.startsWith('studio/') ? `./${at.slice(7)}.ts` : `../${at}.ts`];
  if (!part) throw new Error(`There is no engine part named ${id}`);
  loaded.set(id, await part());
}

export async function runBundle({ code, uses = [], error }: Bundle, name: string): Promise<Record<string, unknown>> {
  if (error || !code) throw new Error(error ?? 'The script is empty.');
  await Promise.all(uses.map(load));
  const module = { exports: {} as Record<string, unknown> };
  new Function('require', 'module', 'exports', `${code}\n//# sourceURL=${name}`)((id: string) => loaded.get(id), module, module.exports);
  return module.exports;
}

/** Muat skrip project yang terbuka, atau muat ulang setelah berkasnya diubah. */
export function loadProjectScript(session: RigmoSession): Promise<void> {
  const id = session.docId;
  return (session.scripts = (async () => {
    let failed = '';
    try {
      const r = await fetch(`/__rigmo_script?id=${encodeURIComponent(id)}`), bundle = (r.ok ? await r.json() : {}) as Bundle;
      if (id !== session.docId) return;
      forgetFilmSets();
      if (bundle.code || bundle.error) await runBundle(bundle, `skrip/${id}.js`);
    } catch (e) {
      failed = e instanceof Error ? e.message : String(e);
      console.error(`Skrip ${id}:`, e);
    }
    session.scriptError = failed;
    session.notify();
  })());
}
