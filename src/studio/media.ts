/** Alamat suara dan gambar. `media/lagu.mp3` milik project yang terbuka (`projects/<project>/media/`), selain itu aset aplikasi. */
let home = '';
/** Dipanggil sesi saat project lain dibuka. */
export const setMediaHome = (docId: string) => void (home = docId);

export function mediaUrl(url: string): string {
  if (url.startsWith('media/')) return `/__rigmo_media/${encodeURIComponent(home)}/${encodeURIComponent(url.slice(6))}`;
  return ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/') + url.replace(/^\//, '');
}

/** Masukkan file ke project yang terbuka. Hasil: alamat untuk ditulis di data scene. */
export async function addMedia(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const r = await fetch(`/__rigmo_media/${encodeURIComponent(home)}/${encodeURIComponent(name)}`, { method: 'POST', body: bytes });
  const got = (await r.json()) as { name?: string; error?: string };
  if (!got.name) throw new Error(got.error ?? `${name} tidak bisa dimasukkan.`);
  return `media/${got.name}`;
}
