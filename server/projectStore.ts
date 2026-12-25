/**
 * Penyimpanan project di folder `projects/` (ikut git, jadi bisa di-push dan dibaca utuh di komputer lain):
 *
 *   projects/<project>/project.json          judul, daftar map, urutan scene
 *   projects/<project>/scenes/<scene>.json   satu file per scene (kamera, gerak, look)
 *   projects/<project>/media/                suara milik project (server/media.ts)
 *   projects/<project>/skrip/                kode khusus film ini (server/scripts.ts)
 *
 * Hanya file yang isinya berubah yang ditulis. Yang dihapus dipindah ke `rigmo-data/trash/`, bukan dibuang.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

type Json = Record<string, unknown>;
type SceneJson = Json & { id: string };
export type ProjectJson = Json & { title: string; savedAt: string; projects: SceneJson[]; maps?: Array<{ name: string }> };

/** JSON yang enak dibaca di git diff: objek dan array pendek satu baris, sisanya bertingkat. */
export function prettyJson(value: unknown, indent = ''): string {
  const flat = JSON.stringify(value);
  if (flat === undefined) return 'null';
  if (typeof value !== 'object' || value === null || flat.length + indent.length <= 150) return flat;
  const inner = indent + ' ';
  if (Array.isArray(value)) {
    // Deret angka panjang tetap padat.
    if (value.every((v) => typeof v === 'number')) return flat;
    return `[\n${value.map((v) => inner + prettyJson(v, inner)).join(',\n')}\n${indent}]`;
  }
  const rows = Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${prettyJson(v, inner)}`);
  return `{\n${rows.join(',\n')}\n${indent}}`;
}

/** Tulis utuh: disiapkan di sampingnya lalu ditukar, jadi yang membaca di tengah jalan tidak pernah mendapat file setengah jadi. */
export function writeWhole(file: string, data: string | Uint8Array) {
  fs.writeFileSync(`${file}.tmp`, data);
  fs.renameSync(`${file}.tmp`, file);
}

/** Nama folder yang aman dipakai sebagai id. */
export const safeId = (id: string) => /^[\w.-]{1,100}$/.test(id) && !id.startsWith('.');

export function projectStore(root: string) {
  const dir = path.join(root, 'projects'), trash = path.join(root, 'rigmo-data', 'trash');
  const safe = safeId;
  const home = (id: string) => path.join(dir, id);
  const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as Json;
  const write = (file: string, value: unknown) => {
    const text = prettyJson(value) + '\n';
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeWhole(file, text);
  };
  const toTrash = (from: string, name: string) => {
    if (!fs.existsSync(from)) return;
    fs.mkdirSync(trash, { recursive: true });
    fs.renameSync(from, path.join(trash, `${new Date().toISOString().replace(/[:.]/g, '-')}_${name}`));
  };
  return {
    list() {
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir).filter((id) => safe(id) && fs.existsSync(path.join(home(id), 'project.json'))).map((id) => {
        const p = read(path.join(home(id), 'project.json')) as Json & { maps?: Array<{ name: string }>; scenes?: string[] };
        return { docId: id, title: p.title, savedAt: p.savedAt, mapName: p.maps?.map((m) => m.name).join(', '), sceneIds: p.scenes ?? [] };
      });
    },
    get(id: string): ProjectJson | null {
      const file = path.join(home(id), 'project.json');
      if (!safe(id) || !fs.existsSync(file)) return null;
      const { scenes = [], ...head } = read(file) as Json & { scenes?: string[] };
      const projects = scenes.map((s) => path.join(home(id), 'scenes', `${s}.json`)).filter((f) => fs.existsSync(f)).map((f) => read(f) as SceneJson);
      return { ...head, docId: id, projects } as unknown as ProjectJson;
    },
    put(id: string, project: ProjectJson) {
      if (!safe(id) || !Array.isArray(project.projects) || !project.projects.length || !project.projects.every((s) => safe(s.id))) throw new Error('invalid project');
      const { projects: scenes, docId: _id, ...head } = project;
      for (const s of scenes) write(path.join(home(id), 'scenes', `${s.id}.json`), s);
      write(path.join(home(id), 'project.json'), { ...head, scenes: scenes.map((s) => s.id) });
      const keep = new Set(scenes.map((s) => `${s.id}.json`)), folder = path.join(home(id), 'scenes');
      for (const f of fs.readdirSync(folder)) if (f.endsWith('.json') && !keep.has(f)) toTrash(path.join(folder, f), `${id}__${f}`);
    },
    remove(id: string) {
      if (safe(id)) toTrash(home(id), id);
    },
    /** Sidik isi project di disk, '' kalau belum ada. Berubah juga saat filenya diedit dari luar aplikasi. */
    stamp(id: string): string {
      const file = path.join(home(id), 'project.json');
      if (!safe(id) || !fs.existsSync(file)) return '';
      const text = fs.readFileSync(file), hash = createHash('sha1').update(text);
      for (const s of (JSON.parse(text.toString('utf8')) as { scenes?: string[] }).scenes ?? []) {
        const scene = path.join(home(id), 'scenes', `${s}.json`);
        if (fs.existsSync(scene)) hash.update(fs.readFileSync(scene));
      }
      return hash.digest('hex').slice(0, 16);
    },
    /** Suara dan skrip project ikut saat project-nya diduplikat. */
    copyExtras(from: string, to: string) {
      if (!safe(from) || !safe(to)) return;
      for (const part of ['media', 'skrip']) {
        const src = path.join(home(from), part), dst = path.join(home(to), part);
        if (fs.existsSync(src) && !fs.existsSync(dst)) fs.cpSync(src, dst, { recursive: true });
      }
    },
  };
}
