/**
 * Semua yang ditulis aplikasi ke disk, satu pintu. Dipakai dev server Vite dan aplikasi desktop (desktop/main.ts).
 *
 *   /__rigmo_doc     projects/<project>/        project dan scene-nya (ikut git)
 *   /__rigmo_maps    maps/<id>.json             base map buatan user (ikut git)
 *   /__rigmo_looks   looks/<id>.json            preset look buatan user (ikut git)
 *   /__rigmo_takes   actor-anim/takes/<id>.json rekaman gerak (ikut git)
 *   /__rigmo_poses   actor-anim/poses.json      pose tersimpan
 *   /__rigmo_cast    rigmo-data/cast/<id>.json  pemeran buatan user
 *   /__rigmo_render  renders/<job>/             render film
 *   /__rigmo_anomaly logs/mount_anomalies.log   catatan uji naik turun kuda
 */
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { jsonFolder, type Store } from './jsonFolder';
import { projectStore } from './projectStore';
import { readBody, renderRoutes } from './render';

type Send = (code: number, body: unknown) => void;
type Route = (req: IncomingMessage, url: URL, send: Send) => unknown;

function storeRoute(store: Store): Route {
  return async (req, url, send) => {
    const id = url.searchParams.get('id'), base = url.searchParams.get('base');
    if (req.method === 'GET' && !id) return send(200, store.list());
    if (!id) return send(400, { error: 'id' });
    if (req.method === 'GET') {
      const found = store.get(id);
      return found ? send(200, found) : send(404, { error: 'not found' });
    }
    if (req.method === 'DELETE') {
      store.remove(id);
      return send(200, { ok: true });
    }
    if (req.method !== 'POST') return send(405, { error: 'method' });
    const value = JSON.parse((await readBody(req)).toString('utf8'));
    // Versi disk berubah sejak project dibuka (git pull, AI): jangan ditimpa diam-diam.
    const now = base === null ? null : (store.get(id) as { savedAt?: string } | null);
    if (now && (now.savedAt ?? '') !== base) return send(409, { error: 'conflict' });
    store.put(id, value as never);
    return send(200, { ok: true });
  };
}

/** Satu file teks yang hanya bertambah. */
function logRoute(file: string): Route {
  return async (req, _url, send) => {
    if (req.method === 'DELETE') fs.rmSync(file, { force: true });
    else if (req.method === 'POST') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, await readBody(req));
    } else return send(200, { text: fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '' });
    return send(200, { ok: true, file });
  };
}

/** Menjawab `/__rigmo_*`. false = bukan urusan API ini. */
export function rigmoApi(root: string) {
  const at = (...p: string[]) => path.join(root, ...p), trash = at('rigmo-data', 'trash');
  const routes: Record<string, Route> = {
    doc: storeRoute(projectStore(root)),
    maps: storeRoute(jsonFolder(at('maps'), trash)),
    looks: storeRoute(jsonFolder(at('looks'), trash)),
    cast: storeRoute(jsonFolder(at('rigmo-data', 'cast'), trash)),
    takes: storeRoute(jsonFolder(at('actor-anim', 'takes'), trash, {
      compact: true,
      summary: (c) => ({ id: c.id, name: c.name, createdAt: c.createdAt, n: c.n, mounted: c.mounted, hasHuman: !!(c.human as unknown[])?.length, hasHorse: !!(c.horse as unknown[])?.length }),
    })),
    poses: storeRoute(jsonFolder(at('actor-anim'), trash, { compact: true })),
    render: renderRoutes(at('renders')),
    anomaly: logRoute(at('logs', 'mount_anomalies.log')),
  };
  return (req: IncomingMessage, res: ServerResponse): boolean => {
    const url = new URL(req.url ?? '/', 'http://x');
    const route = routes[/^\/__rigmo_(\w+)/.exec(url.pathname)?.[1] ?? ''];
    if (!route) return false;
    // Halaman lain di browser tidak boleh ikut menulis ke folder project.
    const { origin, host } = req.headers, foreign = !!origin && !!host && new URL(origin).host !== host;
    const send: Send = (code, body) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (foreign && req.method !== 'GET') return send(403, { error: 'origin' }), true;
    void (async () => route(req, url, send))().catch((err) => send(400, { error: String(err) }));
    return true;
  };
}
