/**
 * undoStore.ts — riwayat Undo/Redo editor yang BERTAHAN setelah refresh (IndexedDB).
 *
 * Tiap langkah = satu snapshot JSON file proyek, disimpan sebagai record terpisah (`snap:<id>`), plus satu record
 * `meta` berisi urutan id undo/redo dan `head` = sidik (hash) isi file saat riwayat terakhir disimpan.
 * Saat start, riwayat hanya dipulihkan bila isi file yang termuat SAMA dengan `head` — kalau file berubah di luar
 * editor (mis. file cine diganti), riwayat dibuang supaya Undo tidak pernah memulihkan keadaan basi.
 */

const DB_NAME = 'rigmo-undo';
const STORE = 'kv';

interface UndoMeta {
  undo: number[];
  redo: number[];
  head: string;
  nextId: number;
}

/** Sidik isi file (FNV-1a 32-bit + panjang) — cukup untuk mendeteksi perubahan di luar editor. */
export function fileHash(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${json.length}:${(h >>> 0).toString(16)}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}

export class PersistentUndo {
  private db: Promise<IDBDatabase> | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private meta: UndoMeta = { undo: [], redo: [], head: '', nextId: 1 };
  /** false sampai `restore()` selesai — perubahan sebelum itu tidak ditulis agar tidak menimpa riwayat lama. */
  private ready = false;

  private get available() {
    return typeof indexedDB !== 'undefined';
  }

  private conn(): Promise<IDBDatabase> {
    if (!this.db) this.db = openDb();
    return this.db;
  }

  /** Antrekan operasi tulis berurutan (put/delete) dalam satu transaksi. */
  private write(ops: Array<[key: string, value: unknown | undefined]>) {
    if (!this.available || !this.ready) return;
    this.chain = this.chain
      .then(async () => {
        const db = await this.conn();
        await new Promise<void>((res, rej) => {
          const tx = db.transaction(STORE, 'readwrite');
          const st = tx.objectStore(STORE);
          for (const [k, v] of ops) {
            if (v === undefined) st.delete(k);
            else st.put(v, k);
          }
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
          tx.onabort = () => rej(tx.error);
        });
      })
      .catch(() => {
        // kuota penuh / IDB diblok → riwayat tetap jalan di memori
      });
  }

  private metaOp(): [string, UndoMeta] {
    return ['meta', { ...this.meta, undo: [...this.meta.undo], redo: [...this.meta.redo] }];
  }

  /** Langkah baru di tumpukan undo (redo dikosongkan). `dropped` = jumlah langkah terlama yang dibuang (batas). */
  pushUndo(snap: string, dropped: number) {
    const id = this.meta.nextId++;
    const ops: Array<[string, unknown]> = [[`snap:${id}`, snap]];
    this.meta.undo.push(id);
    for (const old of this.meta.undo.splice(0, dropped)) ops.push([`snap:${old}`, undefined]);
    for (const r of this.meta.redo) ops.push([`snap:${r}`, undefined]);
    this.meta.redo = [];
    ops.push(this.metaOp());
    this.write(ops);
  }

  /** Undo: snapshot teratas undo dipakai (dihapus), keadaan sekarang `current` masuk redo. */
  undo(current: string) {
    const used = this.meta.undo.pop();
    const id = this.meta.nextId++;
    this.meta.redo.push(id);
    const ops: Array<[string, unknown]> = [[`snap:${id}`, current]];
    if (used !== undefined) ops.push([`snap:${used}`, undefined]);
    ops.push(this.metaOp());
    this.write(ops);
  }

  /** Redo: kebalikan `undo`. */
  redo(current: string) {
    const used = this.meta.redo.pop();
    const id = this.meta.nextId++;
    this.meta.undo.push(id);
    const ops: Array<[string, unknown]> = [[`snap:${id}`, current]];
    if (used !== undefined) ops.push([`snap:${used}`, undefined]);
    ops.push(this.metaOp());
    this.write(ops);
  }

  /** Catat sidik isi file terkini (dipanggil tiap autosave). */
  setHead(fileJson: string) {
    const h = fileHash(fileJson);
    if (h === this.meta.head) return;
    this.meta.head = h;
    this.write([this.metaOp()]);
  }

  /**
   * Muat riwayat tersimpan bila `head` cocok dengan isi file sekarang → { undo, redo } (lama → baru).
   * Tidak cocok / kosong → riwayat lama dihapus, kembalikan null.
   */
  async restore(currentFileJson: string): Promise<{ undo: string[]; redo: string[] } | null> {
    if (!this.available) return null;
    try {
      const db = await this.conn();
      const get = (k: string) =>
        new Promise<unknown>((res, rej) => {
          const rq = db.transaction(STORE, 'readonly').objectStore(STORE).get(k);
          rq.onsuccess = () => res(rq.result);
          rq.onerror = () => rej(rq.error);
        });
      const meta = (await get('meta')) as UndoMeta | undefined;
      const head = fileHash(currentFileJson);
      if (meta && meta.head === head && (meta.undo.length || meta.redo.length)) {
        const undo = (await Promise.all(meta.undo.map((id) => get(`snap:${id}`)))) as Array<string | undefined>;
        const redo = (await Promise.all(meta.redo.map((id) => get(`snap:${id}`)))) as Array<string | undefined>;
        if (undo.every((s) => typeof s === 'string') && redo.every((s) => typeof s === 'string')) {
          this.meta = { ...meta, undo: [...meta.undo], redo: [...meta.redo] };
          this.ready = true;
          return { undo: undo as string[], redo: redo as string[] };
        }
      }
      // tidak cocok → mulai riwayat baru (bersihkan record lama)
      await new Promise<void>((res, rej) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      this.meta = { undo: [], redo: [], head, nextId: 1 };
      this.ready = true;
      this.write([this.metaOp()]);
      return null;
    } catch {
      return null;
    }
  }

  /** Riwayat di memori saat restore belum selesai → tulis ulang semuanya setelah siap. */
  seed(undo: string[], redo: string[], fileJson: string) {
    this.meta = { undo: [], redo: [], head: fileHash(fileJson), nextId: this.meta.nextId };
    const ops: Array<[string, unknown]> = [];
    for (const s of undo) {
      const id = this.meta.nextId++;
      this.meta.undo.push(id);
      ops.push([`snap:${id}`, s]);
    }
    for (const s of redo) {
      const id = this.meta.nextId++;
      this.meta.redo.push(id);
      ops.push([`snap:${id}`, s]);
    }
    ops.push(this.metaOp());
    this.write(ops);
  }
}
