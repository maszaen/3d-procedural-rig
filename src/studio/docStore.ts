/**
 * docStore.ts — Tempat project disimpan.
 *
 *  Disk (`projects/`) adalah simpanan utama dan ikut git. Browser (localStorage + IndexedDB) menyimpan
 *  salinan yang sama untuk start cepat dan saat server mati. Yang `savedAt`-nya terbaru yang dibuka.
 */
export interface DocMeta {
  docId: string;
  title: string;
  mapName?: string;
  savedAt: string;
  sceneIds: string[];
}

/** Label lama (judul project/scene, nama map) yang masih memakai em-dash dirapikan saat dimuat: app tidak memakai em-dash. */
export const tidyLabel = (s: string): string => (s && s.includes('\u2014') ? s.replace(/\s*\u2014\s*/g, ' · ') : s);
const tidyMeta = (d: DocMeta): DocMeta => ({ ...d, title: tidyLabel(d.title ?? ''), mapName: d.mapName && tidyLabel(d.mapName) });

const LS_INDEX = 'rigmo.max.docs.v2';
const LS_ACTIVE = 'rigmo.max.activeDoc.v2';
const LS_DOC = (id: string) => `rigmo.max.doc.v2:${id}`;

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

/** `stamp` = sidik isinya di disk, lihat server/projectStore.ts. */
export async function diskGet(id: string): Promise<{ text: string; stamp: string } | null> {
  try {
    const r = await fetch(`/__rigmo_doc?id=${encodeURIComponent(id)}`);
    return r.ok ? { text: await r.text(), stamp: r.headers.get('X-Stamp') ?? '' } : null;
  } catch {
    return null;
  }
}

export async function diskStamp(id: string): Promise<string> {
  try {
    const r = await fetch(`/__rigmo_doc?id=${encodeURIComponent(id)}&stamp`);
    return r.ok ? ((await r.json()) as { stamp: string }).stamp : '';
  } catch {
    return '';
  }
}

/**
 * Tulis project ke disk. `base` = sidik versi disk yang jadi dasar editan: bila disk sudah berubah sejak itu (git pull,
 * AI mengedit filenya) hasilnya `conflict` dan tidak ada yang ditimpa. `from` = project asal, suara dan skripnya ikut.
 */
export async function diskPut(id: string, text: string, { base, from, keepalive = false }: { base?: string; from?: string; keepalive?: boolean } = {}): Promise<{ state: 'ok' | 'conflict' | 'offline'; stamp: string }> {
  try {
    const q = new URLSearchParams({ id, ...(base !== undefined && { base }), ...(from && { from }) });
    const r = await fetch(`/__rigmo_doc?${q}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text,
      keepalive: keepalive && text.length < 60000,
    });
    return { state: r.ok ? 'ok' : r.status === 409 ? 'conflict' : 'offline', stamp: r.ok ? ((await r.json()) as { stamp?: string }).stamp ?? '' : '' };
  } catch {
    return { state: 'offline', stamp: '' };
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

/** savedAt dari teks project tanpa parse penuh. */
export function savedAtOf(text: string | null): string {
  if (!text) return '';
  const m = /"savedAt"\s*:\s*"([^"]+)"/.exec(text.slice(0, 600));
  return m ? m[1] : '';
}
