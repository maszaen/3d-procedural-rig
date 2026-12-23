/**
 * docStore.ts — Tempat project dan base map buatan user disimpan.
 *
 *  Disk (`projects/`, `maps/`) adalah simpanan utama dan ikut git. Browser (localStorage + IndexedDB) menyimpan
 *  salinan yang sama untuk start cepat dan saat server mati. Yang `savedAt`-nya terbaru yang dibuka.
 */
import type { RigmoMapSpec } from '../sim/customMap';

export interface DocMeta {
  docId: string;
  title: string;
  mapName?: string;
  savedAt: string;
  sceneIds: string[];
}

export interface MapAsset {
  id: string;
  name: string;
  spec: RigmoMapSpec;
  savedAt: string;
  /** Dari project mana. */
  source?: string;
  about?: string;
}

/** Label lama (judul project/scene, nama map) yang masih memakai em-dash dirapikan saat dimuat: app tidak memakai em-dash. */
export const tidyLabel = (s: string): string => (s && s.includes('\u2014') ? s.replace(/\s*\u2014\s*/g, ' · ') : s);
const tidyMeta = (d: DocMeta): DocMeta => ({ ...d, title: tidyLabel(d.title ?? ''), mapName: d.mapName && tidyLabel(d.mapName) });
const tidyAsset = (a: MapAsset): MapAsset => ({ ...a, name: tidyLabel(a.name ?? '') });

const LS_INDEX = 'rigmo.max.docs.v2';
const LS_ACTIVE = 'rigmo.max.activeDoc.v2';
const LS_DOC = (id: string) => `rigmo.max.doc.v2:${id}`;
const LS_MAPS = 'rigmo.max.mapAssets.v2';

/* ───────── localStorage ───────── */

export function readIndex(): DocMeta[] {
  try {
    const raw = localStorage.getItem(LS_INDEX);
    const arr = raw ? (JSON.parse(raw) as DocMeta[]) : [];
    return Array.isArray(arr) ? arr.filter((d) => d && typeof d.docId === 'string').map(tidyMeta) : [];
  } catch {
    return [];
  }
}

export function writeIndex(list: DocMeta[]) {
  try {
    localStorage.setItem(LS_INDEX, JSON.stringify(list));
  } catch {
    // kuota penuh: indeks tetap ada di memori & disk
  }
}

export function readActiveDocId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE);
  } catch {
    return null;
  }
}

export function writeActiveDocId(id: string) {
  try {
    localStorage.setItem(LS_ACTIVE, id);
  } catch {
    // abaikan
  }
}

export function readLocalDoc(id: string): string | null {
  try {
    return localStorage.getItem(LS_DOC(id));
  } catch {
    return null;
  }
}

/** true bila tersimpan di localStorage (false = kuota penuh; IndexedDB/disk tetap menyimpan). */
export function writeLocalDoc(id: string, text: string): boolean {
  try {
    localStorage.setItem(LS_DOC(id), text);
    return true;
  } catch {
    try {
      localStorage.removeItem(LS_DOC(id)); // jangan biarkan versi lama yang basi
    } catch {
      // abaikan
    }
    return false;
  }
}

export function removeLocalDoc(id: string) {
  try {
    localStorage.removeItem(LS_DOC(id));
  } catch {
    // abaikan
  }
}

export function readLocalMapAssets(): MapAsset[] {
  try {
    const raw = localStorage.getItem(LS_MAPS);
    const arr = raw ? (JSON.parse(raw) as MapAsset[]) : [];
    return Array.isArray(arr) ? arr.filter((a) => a && a.id && a.spec).map(tidyAsset) : [];
  } catch {
    return [];
  }
}

export function writeLocalMapAssets(list: MapAsset[]) {
  try {
    localStorage.setItem(LS_MAPS, JSON.stringify(list));
  } catch {
    // abaikan (disk tetap menyimpan)
  }
}

/* ───────── IndexedDB ───────── */

const IDB_NAME = 'rigmo-projects';
const IDB_STORE = 'docs';
let idbConn: Promise<IDBDatabase> | null = null;
function idb(): Promise<IDBDatabase> {
  if (!idbConn) {
    idbConn = new Promise((res, rej) => {
      const rq = indexedDB.open(IDB_NAME, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(IDB_STORE);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  return idbConn;
}

export async function idbGet(id: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await idb();
    return await new Promise((res, rej) => {
      const rq = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(id);
      rq.onsuccess = () => res(typeof rq.result === 'string' ? rq.result : null);
      rq.onerror = () => rej(rq.error);
    });
  } catch {
    return null;
  }
}

export async function idbPut(id: string, text: string | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await idb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      if (text === null) tx.objectStore(IDB_STORE).delete(id);
      else tx.objectStore(IDB_STORE).put(text, id);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  } catch {
    // abaikan
  }
}

/* ───────── disk (dev server) ───────── */

export async function diskList(): Promise<DocMeta[] | null> {
  try {
    const r = await fetch('/__rigmo_doc');
    if (!r.ok) return null;
    const arr = (await r.json()) as DocMeta[];
    return Array.isArray(arr) ? arr.filter((d) => d && typeof d.docId === 'string').map(tidyMeta) : null;
  } catch {
    return null;
  }
}

export async function diskGet(id: string): Promise<string | null> {
  try {
    const r = await fetch(`/__rigmo_doc?id=${encodeURIComponent(id)}`);
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

/**
 * Tulis project ke disk. `base` = `savedAt` versi disk yang jadi dasar editan: bila disk sudah berubah sejak itu
 * (git pull, AI mengedit filenya) hasilnya `conflict` dan tidak ada yang ditimpa.
 */
export async function diskPut(id: string, text: string, { base, keepalive = false }: { base?: string; keepalive?: boolean } = {}): Promise<'ok' | 'conflict' | 'offline'> {
  try {
    const r = await fetch(`/__rigmo_doc?id=${encodeURIComponent(id)}${base === undefined ? '' : `&base=${encodeURIComponent(base)}`}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text,
      keepalive: keepalive && text.length < 60000,
    });
    return r.ok ? 'ok' : r.status === 409 ? 'conflict' : 'offline';
  } catch {
    return 'offline';
  }
}

/* ───────── editan yang belum sampai ke disk ───────── */
const LS_UNSAVED = (id: string) => `rigmo.max.unsaved.v2:${id}`;
export function markUnsaved(id: string, on: boolean) {
  try {
    if (on) localStorage.setItem(LS_UNSAVED(id), '1');
    else localStorage.removeItem(LS_UNSAVED(id));
  } catch {
    // abaikan
  }
}
export function isUnsaved(id: string): boolean {
  try {
    return localStorage.getItem(LS_UNSAVED(id)) === '1';
  } catch {
    return false;
  }
}

export async function diskDelete(id: string): Promise<void> {
  try {
    await fetch(`/__rigmo_doc?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // abaikan
  }
}

export async function diskMapAssets(): Promise<MapAsset[] | null> {
  try {
    const r = await fetch('/__rigmo_mapasset');
    if (!r.ok) return null;
    const arr = (await r.json()) as MapAsset[];
    return Array.isArray(arr) ? arr.filter((a) => a && a.id && a.spec).map(tidyAsset) : null;
  } catch {
    return null;
  }
}

export async function diskPutMapAsset(a: MapAsset): Promise<boolean> {
  try {
    const r = await fetch(`/__rigmo_mapasset?id=${encodeURIComponent(a.id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(a, null, 1),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export async function diskDeleteMapAsset(id: string): Promise<void> {
  try {
    await fetch(`/__rigmo_mapasset?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // abaikan
  }
}

/** savedAt dari teks project tanpa parse penuh. */
export function savedAtOf(text: string | null): string {
  if (!text) return '';
  const m = /"savedAt"\s*:\s*"([^"]+)"/.exec(text.slice(0, 600));
  return m ? m[1] : '';
}
