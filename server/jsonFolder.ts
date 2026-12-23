import fs from 'node:fs';
import path from 'node:path';
import { prettyJson } from './projectStore';

/** Simpanan data: GET tanpa id = daftar, GET ?id= = isi, POST ?id= = tulis, DELETE ?id= = pindah ke rigmo-data/trash. */
export interface Store {
  list(): unknown[];
  get(id: string): unknown;
  put(id: string, value: never): void;
  remove(id: string): void;
}

/** Satu folder berisi satu file JSON per entri. `summary` = isi daftar bila entri lengkapnya terlalu besar. */
export function jsonFolder(folder: string, trash: string, { summary = (v: Record<string, unknown>): unknown => v, compact = false } = {}): Store {
  const file = (id: string) => {
    if (!/^[\w.-]{1,100}$/.test(id) || id.startsWith('.')) throw new Error('id');
    return path.join(folder, `${id}.json`);
  };
  const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
  return {
    list() {
      if (!fs.existsSync(folder)) return [];
      return fs.readdirSync(folder).filter((f) => f.endsWith('.json')).flatMap((f) => {
        try {
          return [summary(read(path.join(folder, f)))];
        } catch {
          return []; // file rusak: lewati, jangan menggagalkan seluruh daftar
        }
      });
    },
    get: (id) => (fs.existsSync(file(id)) ? read(file(id)) : null),
    put(id, value) {
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(file(id), (compact ? JSON.stringify(value) : prettyJson(value)) + '\n', 'utf8');
    },
    remove(id) {
      if (!fs.existsSync(file(id))) return;
      fs.mkdirSync(trash, { recursive: true });
      fs.renameSync(file(id), path.join(trash, `${Date.now()}_${id}.json`));
    },
  };
}
