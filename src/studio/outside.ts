/**
 * Mendengar kabar dari luar aplikasi (server/news.ts): file project yang diedit AI atau git langsung tampil, skrip yang
 * disimpan langsung dipakai, dan perintah `rigmo` dikerjakan di aplikasi yang sedang terbuka.
 */
import type { News } from '../../server/news';
import { COMMANDS } from './commands';
import type { RigmoSession } from './rigmoSession';
import type { RigmoStage } from './rigmoStage';
import { loadProjectScript } from './scripts';
import type { FilmTap } from './tap';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function listenOutside(session: RigmoSession, stage: RigmoStage, film: FilmTap): () => void {
  let on = true, doc = '';
  const follow = () => {
    if (session.docId === doc) return;
    doc = session.docId;
    void loadProjectScript(session);
  };
  void session.ready.then(() => {
    follow();
    session.subscribe(follow);
  });

  const obey = async ({ id, name, args }: Extract<News, { order: unknown }>['order']) => {
    const mine = await fetch(`/__rigmo_news?take&order=${id}`, { method: 'POST' }).then((r) => r.json()) as { mine: boolean };
    if (!mine.mine) return;
    let result: unknown;
    try {
      const run = COMMANDS[name];
      if (!run) throw new Error(`The command "${name}" does not exist.`);
      result = { ok: true, ...((await run({ session, stage, film }, args)) as object) };
    } catch (e) {
      result = { ok: false, error: e instanceof Error ? e.message : String(e), stack: e instanceof Error ? e.stack : undefined };
    }
    await fetch(`/__rigmo_news?order=${id}`, { method: 'POST', body: JSON.stringify(result) });
  };

  const changed = async (project: string, files: string[]) => {
    if (project !== session.docId) return void (files.includes('project.json') && (await session.refreshDocs()));
    if (files.some((f) => f.startsWith('skrip'))) await loadProjectScript(session);
    if (files.some((f) => /^(project\.json|scenes)/.test(f)) && (await session.diskChanged()) === 'dimuat') session.setSceneRecResult(true, 'Changes from outside were loaded. Ctrl+Z to undo');
  };

  void (async () => {
    await session.ready;
    for (let since: number | null = null; on; ) {
      try {
        const r: Response = await fetch(`/__rigmo_news${since === null ? '' : `?since=${since}`}`);
        if (!r.ok) throw new Error(String(r.status));
        const { n, news } = (await r.json()) as { n: number; news: News[] };
        since = n;
        for (const x of news) {
          if ('order' in x) void obey(x.order);
          else await changed(x.project, x.files);
        }
      } catch {
        await wait(5000);
      }
    }
  })();
  return () => void (on = false);
}
