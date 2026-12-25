/**
 * Kabar dari luar untuk halaman yang terbuka: file project berubah di disk (diedit AI, git pull), atau ada perintah
 * dari `rigmo` (scripts/rigmo.mjs). Halaman menunggu di `/__rigmo_news` sampai ada kabar.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface Order {
  id: string;
  name: string;
  args: Record<string, unknown>;
}
export type News = { n: number } & ({ project: string; files: string[] } | { order: Order });

const HOLD_MS = 25000;

export function newsDesk(root: string) {
  const list: News[] = [], waiting = new Set<() => void>(), answers = new Map<string, (a: unknown) => void>(), taken = new Set<string>();
  let n = 0, pages = 0;
  const tell = (item: { project: string; files: string[] } | { order: Order }) => {
    list.push({ n: ++n, ...item });
    if (list.length > 100) list.shift();
    for (const go of waiting) go();
    waiting.clear();
  };

  const dir = path.join(root, 'projects'), changed = new Map<string, Set<string>>();
  let timer: ReturnType<typeof setTimeout> | undefined, watcher: fs.FSWatcher | undefined;
  const watch = () => {
    if (watcher) return;
    fs.mkdirSync(dir, { recursive: true });
    watcher = fs.watch(dir, { recursive: true, persistent: false }, (_type, name) => {
      const [project, ...file] = (name ?? '').split(path.sep);
      if (!project || !file.length || name!.endsWith('.tmp')) return;
      changed.set(project, (changed.get(project) ?? new Set()).add(file.join('/')));
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const [p, files] of changed) tell({ project: p, files: [...files] });
        changed.clear();
      }, 150);
    });
    watcher.on('error', () => undefined);
  };

  return {
    /** Kabar setelah nomor `since`. Menunggu kalau belum ada. Tanpa nomor: mulai dari sekarang. */
    async wait(since: number | null): Promise<{ n: number; news: News[] }> {
      watch();
      if (since === null || since > n) return { n, news: [] };
      const fresh = () => list.filter((x) => x.n > since);
      if (!fresh().length) {
        pages++;
        await new Promise<void>((done) => {
          const t = setTimeout(done, HOLD_MS);
          // Halaman yang masih menunggu kabar tidak menahan proses yang mau selesai.
          t.unref();
          waiting.add(() => (clearTimeout(t), done()));
        });
        pages--;
      }
      return { n, news: fresh() };
    },
    /** Dua jendela bisa mendengar perintah yang sama. Yang pertama mengambil yang mengerjakan. */
    take: (id: string) => answers.has(id) && !taken.has(id) && !!taken.add(id),
    answer(id: string, result: unknown) {
      answers.get(id)?.(result);
      answers.delete(id);
      taken.delete(id);
    },
    /** Kirim perintah ke halaman dan tunggu jawabannya. */
    async order(name: string, args: Record<string, unknown>): Promise<unknown> {
      // Halaman yang sedang merender film baru sempat menjawab di antara dua gambar.
      for (let i = 0; !pages && i < 240; i++) await new Promise((r) => setTimeout(r, 250));
      if (!pages) throw new Error('Rigmo is open, but its page is not ready yet.');
      const id = Math.random().toString(36).slice(2);
      const reply = new Promise((done) => answers.set(id, done));
      tell({ order: { id, name, args } });
      return reply;
    },
  };
}
export type NewsDesk = ReturnType<typeof newsDesk>;
