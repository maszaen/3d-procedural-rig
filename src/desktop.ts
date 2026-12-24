/**
 * Jalur file masuk dan keluar. Di aplikasi desktop (desktop/main.ts) lewat dialog Buka dan Simpan milik sistem, di
 * browser lewat unduhan dan pemilih file. Yang memakai tidak perlu tahu bedanya.
 */
export interface OpenedFile {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}
interface Pick {
  title?: string;
  /** Nama jenis file di dialog. */
  label: string;
  ext: string[];
}
export interface DesktopBridge {
  saveAs(pick: Pick & { name: string }): Promise<string | null>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  open(pick: Pick & { many?: boolean }): Promise<OpenedFile[]>;
  /** Tunjukkan di Explorer. Kosong = folder kerja. */
  reveal(path?: string): Promise<void>;
  folder(): Promise<{ path: string; fixed: boolean }>;
  changeFolder(): Promise<boolean>;
  onFile(fn: (file: OpenedFile) => void): void;
  /** Kemajuan memuat, 0 sampai 1. Di angka 1 layar pembuka ditutup dan jendela utamanya muncul. */
  boot(label: string, progress: number): void;
}

declare global {
  interface Window {
    /** Diisi desktop/preload.cjs. */
    rigmoDesktop?: DesktopBridge;
  }
}

export const desktop = (): DesktopBridge | undefined => (typeof window === 'undefined' ? undefined : window.rigmoDesktop);
/** Bukan tab browser: Ctrl+W dan Alt sepenuhnya milik Rigmo. */
export const isDesktop = () => !!desktop();

/** Nama file yang aman di semua sistem. */
export const fileName = (title: string, ext: string) => `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Rigmo'}.${ext}`;

/** Hasil: tempat file tersimpan, atau null kalau dibatalkan. */
export async function saveFile(pick: Pick & { name: string }, make: () => Promise<Uint8Array<ArrayBuffer>> | Uint8Array<ArrayBuffer>): Promise<string | null> {
  const app = desktop();
  if (app) {
    const path = await app.saveAs(pick);
    if (path) await app.write(path, await make());
    return path;
  }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([await make()]));
  Object.assign(a, { href: url, download: pick.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return pick.name;
}

/** Kosong kalau dibatalkan. */
export async function openFiles(pick: Pick & { many?: boolean }): Promise<OpenedFile[]> {
  const app = desktop();
  if (app) return app.open(pick);
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: pick.ext.map((e) => `.${e}`).join(), multiple: !!pick.many });
  const files = await new Promise<File[]>((done) => {
    input.onchange = () => done([...(input.files ?? [])]);
    input.oncancel = () => done([]);
    input.click();
  });
  return Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
}
