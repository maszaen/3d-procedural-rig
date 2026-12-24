/**
 * Semua yang ditulis aplikasi ke disk, satu pintu. Dipakai dev server Vite dan aplikasi desktop (desktop/main.ts).
 *
 *   /__rigmo_doc     projects/<project>/        project dan scene-nya (ikut git)
 *   /__rigmo_media   projects/<project>/media/  suara milik project
 *   /__rigmo_script  projects/<project>/skrip/  kode khusus film, sudah disusun
 *   /__rigmo_package project sebagai satu file .rigmo
 *   /__rigmo_maps    maps/<id>.json             base map buatan user (ikut git)
 *   /__rigmo_looks   looks/<id>.json            preset look buatan user (ikut git)
 *   /__rigmo_takes   actor-anim/takes/<id>.json rekaman gerak (ikut git)
 *   /__rigmo_poses   actor-anim/poses.json      pose tersimpan
 *   /__rigmo_cast    rigmo-data/cast/<id>.json  pemeran buatan user
 *   /__rigmo_render  MP4 di tempat pilihan user, atau renders/<job>/
 *   /__rigmo_news    file yang berubah dari luar, dan perintah dari `rigmo`
 *   /__rigmo_order   perintah dari `rigmo`, hanya dengan kunci di rigmo-data/pintu.json
 *   /__rigmo_anomaly logs/mount_anomalies.log   catatan uji naik turun kuda
 */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { jsonFolder, type Store } from './jsonFolder';
import { mediaStore, mediaType } from './media';
import { newsDesk } from './news';
import { hasScripts, packProject, unpackProject } from './package';
import { projectStore } from './projectStore';
import { readBody, renderRoutes } from './render';
import { bundleScript, projectScript } from './scripts';

type Send = (code: number, body: unknown, headers?: Record<string, string>) => void;
type Route = (req: IncomingMessage, url: URL, send: Send) => unknown;

function storeRoute(store: Store): Route {
  return async (req, url, send) => {
    const id = url.searchParams.get('id');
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
    store.put(id, JSON.parse((await readBody(req)).toString('utf8')) as never);
    return send(200, { ok: true });
  };
}

/** Project: seperti simpanan lain, ditambah sidik isi di disk supaya editan dari luar tidak tertimpa. */
function projectRoute(store: ReturnType<typeof projectStore>): Route {
  const plain = storeRoute(store);
  return async (req, url, send) => {
    const q = url.searchParams, id = q.get('id'), base = q.get('base');
    if (!id || req.method === 'DELETE') return plain(req, url, send);
    if (req.method === 'GET') {
      if (q.has('stamp')) return send(200, { stamp: store.stamp(id) });
      const found = store.get(id);
      return found ? send(200, found, { 'X-Stamp': store.stamp(id) }) : send(404, { error: 'not found' });
    }
    const value = JSON.parse((await readBody(req)).toString('utf8')), now = store.stamp(id);
    if (base !== null && now && now !== base) return send(409, { error: 'conflict' });
    store.put(id, value);
    if (q.get('from')) store.copyExtras(q.get('from')!, id);
    return send(200, { ok: true, stamp: store.stamp(id) });
  };
}

function mediaRoute(root: string): Route {
  const store = mediaStore(root);
  return async (req, url, send) => {
    const [, , id = '', name] = url.pathname.split('/').map(decodeURIComponent);
    if (req.method === 'POST') return send(200, { name: store.put(id, name ?? '', await readBody(req)) });
    if (!name) return send(200, store.list(id));
    const bytes = store.get(id, name);
    return bytes ? send(200, bytes, { 'Content-Type': mediaType(name)! }) : send(404, { error: name });
  };
}

function packageRoute(root: string): Route {
  return async (req, url, send) => {
    if (req.method === 'GET') return send(200, packProject(root, url.searchParams.get('id') ?? ''), { 'Content-Type': 'application/zip' });
    const zip = new Uint8Array(await readBody(req)), scripts = url.searchParams.get('scripts');
    // Kode dari orang lain hanya dipasang setelah user mengizinkan.
    if (scripts === null && hasScripts(zip)) return send(200, { scripts: true });
    return send(200, { id: unpackProject(root, zip, scripts === '1') });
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

/**
 * Menjawab `/__rigmo_*`. false = bukan urusan API ini.
 * `granted`: tempat simpan yang dipilih user lewat dialog aplikasi desktop.
 */
export function rigmoApi(root: string, { granted = new Set<string>() } = {}) {
  const at = (...p: string[]) => path.join(root, ...p), trash = at('rigmo-data', 'trash'), desk = newsDesk(root), key = randomUUID();
  const routes: Record<string, Route> = {
    doc: projectRoute(projectStore(root)),
    media: mediaRoute(root),
    package: packageRoute(root),
    script: async (_req, url, send) => send(200, await projectScript(root, url.searchParams.get('id') ?? '')),
    news: async (req, url, send) => {
      const q = url.searchParams, order = q.get('order') ?? '';
      if (req.method !== 'POST') return send(200, await desk.wait(q.has('since') ? Number(q.get('since')) : null));
      if (q.has('take')) return send(200, { mine: desk.take(order) });
      desk.answer(order, JSON.parse((await readBody(req)).toString('utf8')));
      return send(200, { ok: true });
    },
    order: async (req, url, send) => {
      if (req.headers['x-rigmo-key'] !== key) return send(403, { error: 'kunci' });
      const args = JSON.parse((await readBody(req)).toString('utf8') || '{}') as { file?: string; script?: unknown; out?: string };
      if (args.file) args.script = await bundleScript(root, path.resolve(root, args.file));
      if (args.out) granted.add((args.out = path.resolve(root, args.out)));
      return send(200, await desk.order(url.searchParams.get('name') ?? '', args));
    },
    maps: storeRoute(jsonFolder(at('maps'), trash)),
    looks: storeRoute(jsonFolder(at('looks'), trash)),
    cast: storeRoute(jsonFolder(at('rigmo-data', 'cast'), trash)),
    takes: storeRoute(jsonFolder(at('actor-anim', 'takes'), trash, {
      compact: true,
      summary: (c) => ({ id: c.id, name: c.name, createdAt: c.createdAt, n: c.n, mounted: c.mounted, hasHuman: !!(c.human as unknown[])?.length, hasHorse: !!(c.horse as unknown[])?.length }),
    })),
    poses: storeRoute(jsonFolder(at('actor-anim'), trash, { compact: true })),
    render: renderRoutes(root, granted),
    anomaly: logRoute(at('logs', 'mount_anomalies.log')),
  };
  /** Tulis alamat dan kunci supaya perintah `rigmo` di komputer ini menemukan aplikasi yang sedang terbuka. */
  const openDoor = (address: string) => {
    fs.mkdirSync(at('rigmo-data'), { recursive: true });
    fs.writeFileSync(at('rigmo-data', 'pintu.json'), JSON.stringify({ address, key, pid: process.pid }), { mode: 0o600 });
  };
  const answer = (req: IncomingMessage, res: ServerResponse): boolean => {
    const url = new URL(req.url ?? '/', 'http://x');
    const route = routes[/^\/__rigmo_(\w+)/.exec(url.pathname)?.[1] ?? ''];
    if (!route) return false;
    // Halaman lain di browser tidak boleh ikut menulis ke folder project.
    const { origin, host } = req.headers, foreign = !!origin && !!host && new URL(origin).host !== host;
    const send: Send = (code, body, headers) => {
      res.writeHead(code, { 'Content-Type': 'application/json', ...headers });
      res.end(body instanceof Uint8Array ? body : JSON.stringify(body));
    };
    if (foreign && req.method !== 'GET') return send(403, { error: 'origin' }), true;
    void (async () => route(req, url, send))().catch((err) => send(400, { error: err instanceof Error ? err.message : String(err) }));
    return true;
  };
  return Object.assign(answer, { openDoor });
}
