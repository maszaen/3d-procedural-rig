/** Suara dan gambar milik satu project: `projects/<project>/media/`. Di data scene ditulis `media/<file>`. */
import fs from 'node:fs';
import path from 'node:path';
import { safeId } from './projectStore';

const TYPES: Record<string, string> = {
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', glb: 'model/gltf-binary',
};
export const mediaType = (name: string): string | undefined => TYPES[name.split('.').pop()!.toLowerCase()];

export function mediaStore(root: string) {
  const dir = (id: string) => {
    if (!safeId(id)) throw new Error('project');
    return path.join(root, 'projects', id, 'media');
  };
  return {
    list: (id: string) => (fs.existsSync(dir(id)) ? fs.readdirSync(dir(id)).filter((f) => mediaType(f)) : []),
    get(id: string, name: string) {
      const file = path.join(dir(id), path.basename(name));
      return mediaType(name) && fs.existsSync(file) ? fs.readFileSync(file) : null;
    },
    /** Hasil: nama yang dipakai. Nama yang sama dengan isi berbeda diberi nomor, jadi tidak ada yang tertimpa. */
    put(id: string, name: string, bytes: Buffer): string {
      if (!mediaType(name)) throw new Error(`Jenis file tidak didukung: ${name}`);
      const ext = path.extname(name).toLowerCase(), stem = path.basename(name, path.extname(name)).normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^[-.]+|-+$/g, '') || 'media';
      fs.mkdirSync(dir(id), { recursive: true });
      for (let n = 1; ; n++) {
        const as = `${stem}${n > 1 ? `-${n}` : ''}${ext}`, file = path.join(dir(id), as);
        if (fs.existsSync(file) && !fs.readFileSync(file).equals(bytes)) continue;
        fs.writeFileSync(file, bytes);
        return as;
      }
    },
  };
}
