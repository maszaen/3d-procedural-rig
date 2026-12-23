/**
 * Simpanan bersama semua project: base map (`maps/`) dan preset look (`looks/`) buatan user. Satu file JSON per entri
 * di disk (ikut git), dengan salinan di browser supaya langsung tampil dan tetap ada saat server mati.
 */
export interface LibraryEntry {
  id: string;
  name: string;
  savedAt: string;
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(url, init);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
export const postJson = (url: string, body: unknown) =>
  fetchJson(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export class Library<T extends LibraryEntry> {
  items: T[] = [];

  constructor(private readonly kind: 'maps' | 'looks') {
    try {
      this.items = (JSON.parse(localStorage.getItem(this.key) ?? '[]') as T[]).filter((e) => e?.id && e.name);
    } catch {
      this.items = [];
    }
  }

  private get key() {
    return `rigmo.max.lib.${this.kind}.v1`;
  }

  private keep(items: T[]) {
    this.items = items;
    try {
      localStorage.setItem(this.key, JSON.stringify(items));
    } catch {
      // kuota penuh: disk tetap menyimpan
    }
  }

  /** Ambil versi disk. */
  async sync() {
    const disk = await fetchJson<T[]>(`/__rigmo_${this.kind}`);
    if (disk) this.keep(disk.filter((e) => e?.id && e.name));
  }

  async save(item: T) {
    this.keep([...this.items.filter((e) => e.id !== item.id), item]);
    await postJson(`/__rigmo_${this.kind}?id=${encodeURIComponent(item.id)}`, item);
  }

  async remove(id: string) {
    this.keep(this.items.filter((e) => e.id !== id));
    await fetchJson(`/__rigmo_${this.kind}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
}
