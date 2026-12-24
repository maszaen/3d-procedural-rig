/**
 * Project sebagai satu file `.rigmo` (ZIP), untuk dipindah atau dicadangkan. Isinya sama dengan foldernya, ditambah
 * preset look buatan user yang dipakai scene-nya:
 *
 *   rigmo.json   project.json   scenes/   media/   skrip/   looks/
 */
import fs from 'node:fs';
import path from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'three/examples/jsm/libs/fflate.module.js';
import { mediaType } from './media';
import { projectStore, safeId } from './projectStore';

/** Yang boleh ada di dalam paket. Selain ini diabaikan saat dibuka. */
const ALLOWED = /^(project\.json|scenes\/[\w.-]+\.json|media\/[\w.-]+|skrip\/(?:[\w.-]+\/)*[\w.-]+|looks\/[\w.-]+\.json)$/;
const fine = (name: string) => ALLOWED.test(name) && !name.split('/').some((p) => p.startsWith('.')) && (!name.startsWith('media/') || !!mediaType(name));

function walk(dir: string, base = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(dir, e.name), `${base}${e.name}/`)) : [base + e.name]));
}

export function packProject(root: string, id: string): Uint8Array {
  const home = path.join(root, 'projects', id), store = projectStore(root), project = store.get(id);
  if (!project) throw new Error(`Project ${id} does not exist`);
  const names = walk(home).filter(fine), zip: Zippable = {};
  zip['rigmo.json'] = strToU8(JSON.stringify({ rigmo: 'project', versi: 1, nama: project.title, skrip: names.some((n) => n.startsWith('skrip/')) }));
  for (const n of names) zip[n] = [new Uint8Array(fs.readFileSync(path.join(home, n))), { level: n.startsWith('media/') ? 0 : 6 }];
  const text = JSON.stringify(project.projects.map((s) => s.look));
  for (const f of walk(path.join(root, 'looks'))) if (f.endsWith('.json') && text.includes(`"${f.slice(0, -5)}"`)) zip[`looks/${f}`] = new Uint8Array(fs.readFileSync(path.join(root, 'looks', f)));
  return zipSync(zip);
}

/** Membawa kode yang ikut dijalankan saat project-nya dibuka. */
export const hasScripts = (zip: Uint8Array) => Object.keys(unzipSync(zip, { filter: (f) => f.name.startsWith('skrip/') })).length > 0;

/** Bongkar jadi project baru. Tidak pernah menimpa yang sudah ada. `scripts` = kode di dalamnya ikut dipasang. */
export function unpackProject(root: string, zip: Uint8Array, scripts: boolean): string {
  const files = unzipSync(zip, { filter: (f) => fine(f.name) || f.name === 'rigmo.json' });
  if (!files['project.json'] || !files['rigmo.json']) throw new Error('This is not a Rigmo project.');
  const head = JSON.parse(strFromU8(files['project.json'])) as { title?: string }, dir = path.join(root, 'projects');
  const slug = (head.title ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'project';
  let id = slug;
  for (let n = 2; fs.existsSync(path.join(dir, id)); n++) id = `${slug}_${n}`;
  if (!safeId(id)) throw new Error('project name');
  delete files['rigmo.json'];
  for (const [name, bytes] of Object.entries(files)) {
    if (name.startsWith('skrip/') && !scripts) continue;
    const to = name.startsWith('looks/') ? path.join(root, name) : path.join(dir, id, name);
    if (name.startsWith('looks/') && fs.existsSync(to)) continue;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, bytes);
  }
  return id;
}
