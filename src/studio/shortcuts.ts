/**
 * Semua tombol di Rigmo, satu daftar. Yang memakai daftar ini: penangan keyboard (ui/useShortcuts), daftar pintasan
 * (F1), petunjuk di baris status, dan tooltip. `npm test shortcuts` menolak tombol yang bentrok dan memperbarui
 * docs/pintasan.md.
 *
 * Aturan:
 *  - Spasi = putar / jeda di Studio, apa pun yang sedang dilakukan. Naik turun kamera memakai E dan Q.
 *  - W A S D Q E milik gerak. Di Studio tidak ada pintasan lain yang memakainya.
 *  - Alt dan Ctrl tidak pernah ditahan untuk bergerak: Alt membuka menu browser, Ctrl+W menutup tab.
 *  - I, Delete, salin, tempel, dan key sebelumnya/berikutnya bekerja di editor timeline yang terlihat di layar.
 */

/** Keadaan aplikasi saat sebuah tombol berlaku. */
export type KeyContext =
  | 'umum' // di mana saja
  | 'studio' // mode Studio
  | 'terbang' // kamera digerakkan dengan keyboard di Studio
  | 'rekam' // merekam gerak langsung di scene
  | 'playtest'
  | 'jalan' | 'kuda' | 'kendaraan' | 'kereta' | 'bebas' // yang sedang dikendalikan di Playtest atau saat merekam
  | 'pose' // Lab Pose
  | 'modelKuda'; // Lab Kuda

/** Konteks yang bisa aktif bersamaan. `umum` selalu ikut. */
const TOGETHER: KeyContext[][] = [
  ['studio', 'terbang'],
  ...(['jalan', 'kuda', 'kendaraan', 'kereta', 'bebas'] as const).flatMap((c): KeyContext[][] => [['playtest', c], ['rekam', c]]),
];
export const overlap = (a: KeyContext, b: KeyContext) =>
  a === b || a === 'umum' || b === 'umum' || TOGETHER.some((t) => t.includes(a) && t.includes(b));

export interface Shortcut {
  group: string;
  label: string;
  /** Kode fisik (`KeyI`, `Space`, `Ctrl+KeyZ`). Yang pertama yang ditulis di layar. */
  keys: string[];
  in: KeyContext[];
  /** Ditahan untuk bergerak. Dibaca langsung oleh mesin, bukan dijalankan sekali. */
  hold?: true;
  /** Boleh berulang selama ditahan. */
  repeat?: true;
  /** Tetap jalan saat mengetik di kolom. */
  typing?: true;
  /** Ikut tampil di baris status. */
  bar?: true;
}
const def = <T extends Record<string, Shortcut>>(t: T) => t as { [K in keyof T]: Shortcut };

export const SHORTCUTS = def({
  /* ── umum ── */
  save: { group: 'Umum', label: 'Simpan project', keys: ['Ctrl+KeyS'], in: ['umum'], typing: true },
  saveCopy: { group: 'Umum', label: 'Simpan salinan project ke file', keys: ['Ctrl+Shift+KeyS'], in: ['umum'], typing: true },
  openFile: { group: 'Umum', label: 'Buka atau impor file', keys: ['Ctrl+KeyO'], in: ['umum'], typing: true },
  help: { group: 'Umum', label: 'Daftar pintasan', keys: ['F1', 'Shift+Slash'], in: ['umum'], bar: true },
  undo: { group: 'Umum', label: 'Urungkan', keys: ['Ctrl+KeyZ'], in: ['studio'], repeat: true },
  redo: { group: 'Umum', label: 'Ulangi', keys: ['Ctrl+Shift+KeyZ', 'Ctrl+KeyY'], in: ['studio'], repeat: true },
  panel: { group: 'Umum', label: 'Buka atau tutup panel kanan', keys: ['KeyN'], in: ['studio', 'pose', 'modelKuda'] },
  record: { group: 'Umum', label: 'Mulai atau selesai merekam gerak', keys: ['F9'], in: ['studio', 'rekam', 'playtest'], bar: true },
  recordCancel: { group: 'Umum', label: 'Batalkan rekaman', keys: ['Backspace'], in: ['rekam'], bar: true },

  /* ── putar dan playhead ── */
  play: { group: 'Putar dan playhead', label: 'Putar / jeda', keys: ['Space'], in: ['studio'], bar: true },
  frameBack: { group: 'Putar dan playhead', label: 'Mundur satu frame', keys: ['ArrowLeft'], in: ['studio'], repeat: true },
  frameNext: { group: 'Putar dan playhead', label: 'Maju satu frame', keys: ['ArrowRight'], in: ['studio'], repeat: true },
  framesBack: { group: 'Putar dan playhead', label: 'Mundur 10 frame', keys: ['Shift+ArrowLeft'], in: ['studio'], repeat: true },
  framesNext: { group: 'Putar dan playhead', label: 'Maju 10 frame', keys: ['Shift+ArrowRight'], in: ['studio'], repeat: true },
  shotBack: { group: 'Putar dan playhead', label: 'Ke awal shot ini / shot sebelumnya', keys: ['ArrowUp'], in: ['studio'], repeat: true },
  shotNext: { group: 'Putar dan playhead', label: 'Ke shot berikutnya', keys: ['ArrowDown'], in: ['studio'], repeat: true },
  toStart: { group: 'Putar dan playhead', label: 'Ke awal area kerja', keys: ['Home'], in: ['studio'] },
  toEnd: { group: 'Putar dan playhead', label: 'Ke akhir area kerja', keys: ['End'], in: ['studio'] },
  keyBack: { group: 'Putar dan playhead', label: 'Ke key sebelumnya', keys: ['KeyJ', 'BracketLeft'], in: ['studio'], repeat: true },
  keyNext: { group: 'Putar dan playhead', label: 'Ke key berikutnya', keys: ['KeyK', 'BracketRight'], in: ['studio'], repeat: true },

  /* ── mengedit di timeline ── */
  insertKey: { group: 'Timeline', label: 'Pasang key di playhead', keys: ['KeyI'], in: ['studio'], bar: true },
  remove: { group: 'Timeline', label: 'Hapus yang dipilih', keys: ['Delete', 'Backspace'], in: ['studio'] },
  copy: { group: 'Timeline', label: 'Salin key atau pose', keys: ['Ctrl+KeyC'], in: ['studio'] },
  paste: { group: 'Timeline', label: 'Tempel di playhead', keys: ['Ctrl+KeyV'], in: ['studio'] },
  pasteMirror: { group: 'Timeline', label: 'Tempel pose terbalik kiri dan kanan', keys: ['Ctrl+Shift+KeyV'], in: ['studio'] },
  selectAll: { group: 'Timeline', label: 'Pilih semua key di editor ini', keys: ['Ctrl+KeyA'], in: ['studio'] },
  cut: { group: 'Timeline', label: 'Shot baru di playhead dengan kamera terpilih', keys: ['Ctrl+KeyB'], in: ['studio'] },
  bakeTake: { group: 'Timeline', label: 'Ubah take terpilih menjadi key', keys: ['KeyB'], in: ['studio'] },
  fitTimeline: { group: 'Timeline', label: 'Tampilkan seluruh timeline', keys: ['Shift+KeyZ'], in: ['studio'] },
  zoomTimelineIn: { group: 'Timeline', label: 'Perbesar timeline di playhead', keys: ['Equal', 'NumpadAdd'], in: ['studio'], repeat: true },
  zoomTimelineOut: { group: 'Timeline', label: 'Perkecil timeline', keys: ['Minus', 'NumpadSubtract'], in: ['studio'], repeat: true },
  editorCamera: { group: 'Timeline', label: 'Editor Kamera', keys: ['Digit1'], in: ['studio'] },
  editorMotion: { group: 'Timeline', label: 'Editor Gerak', keys: ['Digit2'], in: ['studio'] },
  editorLook: { group: 'Timeline', label: 'Editor Look', keys: ['Digit3'], in: ['studio'] },
  graph: { group: 'Timeline', label: 'Ganti Dope Sheet / Graph Editor', keys: ['Tab'], in: ['studio'] },

  /* ── viewport studio ── */
  cameraView: { group: 'Viewport', label: 'Lihat lewat kamera / viewport bebas', keys: ['Numpad0', 'Digit0'], in: ['studio'], bar: true },
  ortho: { group: 'Viewport', label: 'Perspektif / ortografik', keys: ['Numpad5', 'Digit5'], in: ['studio'] },
  focus: { group: 'Viewport', label: 'Fokus ke yang dipilih', keys: ['KeyF', 'NumpadDecimal', 'Period'], in: ['studio'], bar: true },
  alignCamera: { group: 'Viewport', label: 'Pindahkan kamera ke sudut pandang ini', keys: ['Ctrl+Alt+Numpad0', 'Ctrl+Alt+Digit0'], in: ['studio'] },
  fly: { group: 'Viewport', label: 'Terbangkan kamera shot', keys: ['KeyV'], in: ['studio'] },
  moveTool: { group: 'Viewport', label: 'Alat geser', keys: ['KeyG'], in: ['studio'] },
  toolShelf: { group: 'Viewport', label: 'Rak alat kiri', keys: ['KeyT'], in: ['studio'] },
  onion: { group: 'Viewport', label: 'Bayangan pose sebelum dan sesudah', keys: ['KeyO'], in: ['studio'] },
  flyMove: { group: 'Viewport', label: 'Terbang maju, kiri, mundur, kanan', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['terbang'], hold: true, bar: true },
  flyUp: { group: 'Viewport', label: 'Terbang naik', keys: ['KeyE'], in: ['terbang'], hold: true, bar: true },
  flyDown: { group: 'Viewport', label: 'Terbang turun', keys: ['KeyQ'], in: ['terbang'], hold: true, bar: true },
  flyFast: { group: 'Viewport', label: 'Terbang cepat', keys: ['Shift'], in: ['terbang'], hold: true, bar: true },

  /* ── playtest ── */
  playPanel: { group: 'Playtest', label: 'Buka atau tutup panel kanan', keys: ['KeyP'], in: ['playtest'] },
  slowmo: { group: 'Playtest', label: 'Gerak lambat', keys: ['KeyT'], in: ['playtest'] },
  control: { group: 'Playtest', label: 'Ganti kendali: orang, kuda, kendaraan', keys: ['KeyV'], in: ['jalan', 'kuda', 'kendaraan', 'kereta'], bar: true },
  interact: { group: 'Playtest', label: 'Naik atau turun (kuda, mobil, kereta)', keys: ['KeyE'], in: ['jalan', 'kuda', 'kendaraan', 'kereta'], bar: true },
  inputLog: { group: 'Playtest', label: 'Catatan tombol', keys: ['F8'], in: ['playtest'] },

  walk: { group: 'Jalan kaki', label: 'Jalan (tombol panah juga bisa)', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['jalan'], hold: true, bar: true },
  run: { group: 'Jalan kaki', label: 'Lari', keys: ['Shift'], in: ['jalan'], hold: true, bar: true },
  jump: { group: 'Jalan kaki', label: 'Lompat / panjat', keys: ['Space'], in: ['jalan'], hold: true, bar: true },
  crouch: { group: 'Jalan kaki', label: 'Jongkok', keys: ['KeyC'], in: ['jalan'], bar: true },
  sneak: { group: 'Jalan kaki', label: 'Mengendap', keys: ['KeyX'], in: ['jalan'], bar: true },
  sit: { group: 'Jalan kaki', label: 'Duduk', keys: ['KeyF'], in: ['jalan'], bar: true },
  lean: { group: 'Jalan kaki', label: 'Bersandar', keys: ['KeyR'], in: ['jalan'], bar: true },
  whistle: { group: 'Jalan kaki', label: 'Panggil kuda', keys: ['KeyH'], in: ['jalan', 'kuda'], bar: true },
  autoRoam: { group: 'Jalan kaki', label: 'Kuda jalan sendiri', keys: ['KeyG'], in: ['jalan', 'kuda'] },
  horseFall: { group: 'Jalan kaki', label: 'Jatuhkan kuda (uji ragdoll)', keys: ['KeyK'], in: ['jalan', 'kuda'] },

  ride: { group: 'Berkuda', label: 'Arahkan kuda', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['kuda'], hold: true, bar: true },
  pace: { group: 'Berkuda', label: 'Tambah kecepatan (ketuk berulang)', keys: ['Shift'], in: ['kuda'], hold: true, bar: true },
  brake: { group: 'Berkuda', label: 'Rem / mundur', keys: ['KeyQ'], in: ['kuda'], hold: true, bar: true },
  horseJump: { group: 'Berkuda', label: 'Lompat / angkat kaki depan', keys: ['Space'], in: ['kuda'], hold: true, bar: true },

  drive: { group: 'Kendaraan', label: 'Gas, setir, rem', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['kendaraan'], hold: true, bar: true },
  handbrake: { group: 'Kendaraan', label: 'Rem tangan', keys: ['Space'], in: ['kendaraan'], hold: true, bar: true },
  bedUp: { group: 'Kendaraan', label: 'Bak truk naik', keys: ['KeyB'], in: ['kendaraan'], hold: true },
  bedDown: { group: 'Kendaraan', label: 'Bak truk turun / bucket membuka', keys: ['KeyN'], in: ['kendaraan'], hold: true },
  bucket: { group: 'Kendaraan', label: 'Bucket mengeruk', keys: ['KeyM'], in: ['kendaraan'], hold: true },
  boom: { group: 'Kendaraan', label: 'Boom turun dan naik', keys: ['KeyI', 'KeyK'], in: ['kendaraan'], hold: true },
  swing: { group: 'Kendaraan', label: 'Putar kabin excavator', keys: ['KeyJ', 'KeyL'], in: ['kendaraan'], hold: true },
  stick: { group: 'Kendaraan', label: 'Lengan excavator', keys: ['KeyU', 'KeyO'], in: ['kendaraan'], hold: true },

  throttle: { group: 'Kereta', label: 'Gas', keys: ['KeyW'], in: ['kereta'], hold: true, bar: true },
  trainBrake: { group: 'Kereta', label: 'Rem / mundur', keys: ['KeyS'], in: ['kereta'], hold: true, bar: true },
  emergency: { group: 'Kereta', label: 'Rem darurat', keys: ['Space'], in: ['kereta'], hold: true, bar: true },
  cruise: { group: 'Kereta', label: 'Tahan kecepatan', keys: ['KeyC'], in: ['kereta'], bar: true },
  trainWhistle: { group: 'Kereta', label: 'Peluit', keys: ['KeyH'], in: ['kereta'], bar: true },

  freeMove: { group: 'Kamera bebas Playtest', label: 'Terbang', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['bebas'], hold: true, bar: true },
  freeUp: { group: 'Kamera bebas Playtest', label: 'Naik', keys: ['KeyE'], in: ['bebas'], hold: true, bar: true },
  freeDown: { group: 'Kamera bebas Playtest', label: 'Turun', keys: ['KeyQ'], in: ['bebas'], hold: true, bar: true },
  freeFast: { group: 'Kamera bebas Playtest', label: 'Cepat', keys: ['Shift'], in: ['bebas'], hold: true, bar: true },

  /* ── lab ── */
  posePlay: { group: 'Lab Pose', label: 'Putar / jeda', keys: ['Space'], in: ['pose'], bar: true },
  poseBack: { group: 'Lab Pose', label: 'Mundur 0,02 detik', keys: ['ArrowLeft'], in: ['pose'], repeat: true, bar: true },
  poseNext: { group: 'Lab Pose', label: 'Maju 0,02 detik', keys: ['ArrowRight'], in: ['pose'], repeat: true, bar: true },
  poseRestart: { group: 'Lab Pose', label: 'Ulang dari awal', keys: ['KeyR'], in: ['pose'], bar: true },
  poseFocus: { group: 'Lab Pose', label: 'Fokus ke karakter', keys: ['KeyF'], in: ['pose'], bar: true },
  poseRate1: { group: 'Lab Pose', label: 'Kecepatan 0,1×', keys: ['Digit1'], in: ['pose'] },
  poseRate2: { group: 'Lab Pose', label: 'Kecepatan 0,2×', keys: ['Digit2'], in: ['pose'] },
  poseRate3: { group: 'Lab Pose', label: 'Kecepatan 0,5×', keys: ['Digit3'], in: ['pose'] },
  poseRate4: { group: 'Lab Pose', label: 'Kecepatan normal', keys: ['Digit4'], in: ['pose'] },
});

export type ShortcutId = keyof typeof SHORTCUTS;
export const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];

/** Gerakan mouse, hanya untuk daftar pintasan. */
export const GESTURES: Array<{ group: string; keys: string; label: string }> = [
  { group: 'Timeline', keys: 'Alt + scroll', label: 'Perbesar waktu tepat di kursor, sampai 3 frame' },
  { group: 'Timeline', keys: 'Shift + scroll', label: 'Geser waktu ke samping' },
  { group: 'Timeline', keys: 'Scroll', label: 'Naik turun baris' },
  { group: 'Timeline', keys: 'Ctrl + scroll', label: 'Perbesar nilai (Graph Editor) atau waktu (Dope Sheet)' },
  { group: 'Timeline', keys: 'Seret klik tengah', label: 'Geser tampilan' },
  { group: 'Timeline', keys: 'Seret area kosong', label: 'Pilih beberapa key. Shift menambah pilihan' },
  { group: 'Timeline', keys: 'Shift sambil menyeret', label: 'Lepas atau pakai magnet sementara' },
  { group: 'Viewport', keys: 'Seret klik tengah / kanan', label: 'Putar pandangan. Tanpa mouse tiga tombol: Alt + seret' },
  { group: 'Viewport', keys: 'Scroll', label: 'Maju mundur, atau kecepatan terbang' },
  { group: 'Kolom angka', keys: 'Seret kiri kanan', label: 'Ubah nilai. Shift = halus, Ctrl = per langkah' },
  { group: 'Kolom angka', keys: 'Backspace di atas kolom', label: 'Kembalikan ke nilai awal' },
];

/* ───────── mencocokkan tombol ───────── */


export function chordOf(e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>) {
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code].filter(Boolean).join('+');
}

/** Pintasan yang cocok. Konteks yang disebut lebih dulu menang. */
export function findShortcut(chord: string, contexts: KeyContext[]): ShortcutId | undefined {
  for (const c of [...contexts, 'umum' as const]) {
    const hit = SHORTCUT_IDS.find((id) => !SHORTCUTS[id].hold && SHORTCUTS[id].in.includes(c) && SHORTCUTS[id].keys.includes(chord));
    if (hit) return hit;
  }
}

/** Tombol browser yang tidak bisa dicegah halaman web. */
const RESERVED = new Set(['Ctrl+KeyW', 'Ctrl+KeyT', 'Ctrl+KeyN', 'Ctrl+Shift+KeyW', 'Ctrl+Shift+KeyT', 'Ctrl+Shift+KeyN', 'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Alt+F4', 'F11']);

/** Pasangan pintasan yang bertabrakan, dan yang direbut browser. Kosong = aman. */
export function shortcutProblems(): string[] {
  const out: string[] = [];
  const clash = (a: Shortcut, b: Shortcut) => a.in.some((x) => b.in.some((y) => overlap(x, y)));
  SHORTCUT_IDS.forEach((a, i) => {
    const A = SHORTCUTS[a];
    for (const k of A.keys) {
      if (RESERVED.has(k)) out.push(`${a}: ${k} milik browser`);
      if (A.hold && /^(Ctrl|Alt)/.test(k)) out.push(`${a}: ${k} tidak boleh ditahan`);
    }
    for (const b of SHORTCUT_IDS.slice(i + 1)) {
      const B = SHORTCUTS[b], same = A.keys.filter((k) => B.keys.includes(k));
      if (same.length && clash(A, B)) out.push(`${a} dan ${b} sama-sama memakai ${same.join(', ')}`);
    }
  });
  return out;
}

/* ───────── tulisan di layar ───────── */

const NAMES: Record<string, string> = {
  Space: 'Spasi', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', BracketLeft: '[', BracketRight: ']', Slash: '/', Period: '.', Equal: '+', Minus: '-',
  Numpad0: 'Num 0', Numpad5: 'Num 5', NumpadDecimal: 'Num .', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', Delete: 'Del', Escape: 'Esc',
};
const keyName = (chord: string) =>
  chord === 'Shift+Slash' ? '?' : chord.split('+').map((p) => NAMES[p] ?? p.replace(/^(Key|Digit)/, '')).join('+');

/** Tulisan tombol: `Ctrl+Z`, `Spasi`, `W A S D`. */
export function keyLabel(id: ShortcutId, all = false): string {
  const { keys, hold } = SHORTCUTS[id];
  if (hold) return keys.map(keyName).join(' ');
  return all ? keys.map(keyName).join(' atau ') : keyName(keys[0]);
}
/** Tooltip: `Putar / jeda (Spasi)`. */
export const hint = (id: ShortcutId, text = SHORTCUTS[id].label) => `${text} (${keyLabel(id)})`;

/** Ringkasan satu baris untuk layar rekam: `W A S D jalan · Shift lari`. */
export const contextHint = (c: KeyContext) =>
  SHORTCUT_IDS.filter((id) => SHORTCUTS[id].bar && SHORTCUTS[id].in.includes(c)).map((id) => `${keyLabel(id)} ${SHORTCUTS[id].label.replace(/ \(.*\)/, '').toLowerCase()}`).join(' · ');

export const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
    || (el.tagName === 'INPUT' && !['range', 'checkbox', 'color', 'button'].includes((el as HTMLInputElement).type)));
};


/** Isi docs/pintasan.md. */
export function shortcutsMarkdown(): string {
  const rows = new Map<string, string[]>();
  const add = (g: string, keys: string, label: string) => rows.set(g, [...(rows.get(g) ?? []), `| ${keys} | ${label} |`]);
  for (const id of SHORTCUT_IDS) add(SHORTCUTS[id].group, keyLabel(id, true), SHORTCUTS[id].label);
  for (const g of GESTURES) add(g.group, g.keys, g.label);
  return `# Pintasan Rigmo\n\nDibuat dari \`src/studio/shortcuts.ts\` oleh \`npm test shortcuts -- --tulis\`. Di aplikasi: tekan F1.\n\n`
    + [...rows].map(([g, r]) => `## ${g}\n\n| Tombol | Fungsi |\n| --- | --- |\n${r.join('\n')}\n`).join('\n');
}
