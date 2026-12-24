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
  | 'drone' // menerbangkan kamera drone, sedang merekam atau tidak
  | 'rekam' // merekam gerak langsung di scene
  | 'playtest'
  | 'jalan' | 'kuda' | 'kendaraan' | 'kereta' | 'bebas' // yang sedang dikendalikan di Playtest atau saat merekam
  | 'pose' // Lab Pose
  | 'modelKuda'; // Lab Kuda

/** Konteks yang bisa aktif bersamaan. `umum` selalu ikut. */
const TOGETHER: KeyContext[][] = [
  ['studio', 'terbang'],
  ['studio', 'drone'],
  ['rekam', 'drone'],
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
  save: { group: 'General', label: 'Save project', keys: ['Ctrl+KeyS'], in: ['umum'], typing: true },
  saveCopy: { group: 'General', label: 'Save a copy of the project to a file', keys: ['Ctrl+Shift+KeyS'], in: ['umum'], typing: true },
  openFile: { group: 'General', label: 'Open or import a file', keys: ['Ctrl+KeyO'], in: ['umum'], typing: true },
  help: { group: 'General', label: 'Keyboard shortcuts', keys: ['F1', 'Shift+Slash'], in: ['umum'], bar: true },
  undo: { group: 'General', label: 'Undo', keys: ['Ctrl+KeyZ'], in: ['studio'], repeat: true },
  redo: { group: 'General', label: 'Redo', keys: ['Ctrl+Shift+KeyZ', 'Ctrl+KeyY'], in: ['studio'], repeat: true },
  panel: { group: 'General', label: 'Show or hide the right panel', keys: ['KeyN'], in: ['studio', 'pose', 'modelKuda'] },
  record: { group: 'General', label: 'Start or finish recording', keys: ['F9'], in: ['studio', 'rekam', 'playtest'], bar: true },
  recordCancel: { group: 'General', label: 'Cancel recording', keys: ['Backspace'], in: ['rekam'], bar: true },

  /* ── putar dan playhead ── */
  play: { group: 'Playback', label: 'Play / pause', keys: ['Space'], in: ['studio'], bar: true },
  frameBack: { group: 'Playback', label: 'Back one frame', keys: ['ArrowLeft'], in: ['studio'], repeat: true },
  frameNext: { group: 'Playback', label: 'Forward one frame', keys: ['ArrowRight'], in: ['studio'], repeat: true },
  framesBack: { group: 'Playback', label: 'Back 10 frames', keys: ['Shift+ArrowLeft'], in: ['studio'], repeat: true },
  framesNext: { group: 'Playback', label: 'Forward 10 frames', keys: ['Shift+ArrowRight'], in: ['studio'], repeat: true },
  shotBack: { group: 'Playback', label: 'Start of this shot / previous shot', keys: ['ArrowUp'], in: ['studio'], repeat: true },
  shotNext: { group: 'Playback', label: 'Next shot', keys: ['ArrowDown'], in: ['studio'], repeat: true },
  toStart: { group: 'Playback', label: 'Work area start', keys: ['Home'], in: ['studio'] },
  toEnd: { group: 'Playback', label: 'Work area end', keys: ['End'], in: ['studio'] },
  keyBack: { group: 'Playback', label: 'Previous key', keys: ['KeyJ', 'BracketLeft'], in: ['studio'], repeat: true },
  keyNext: { group: 'Playback', label: 'Next key', keys: ['KeyK', 'BracketRight'], in: ['studio'], repeat: true },

  /* ── mengedit di timeline ── */
  insertKey: { group: 'Timeline', label: 'Insert keyframe at the playhead', keys: ['KeyI'], in: ['studio'], bar: true },
  remove: { group: 'Timeline', label: 'Delete selected', keys: ['Delete', 'Backspace'], in: ['studio'] },
  copy: { group: 'Timeline', label: 'Copy keys or pose', keys: ['Ctrl+KeyC'], in: ['studio'] },
  paste: { group: 'Timeline', label: 'Paste at the playhead', keys: ['Ctrl+KeyV'], in: ['studio'] },
  pasteMirror: { group: 'Timeline', label: 'Paste pose mirrored', keys: ['Ctrl+Shift+KeyV'], in: ['studio'] },
  selectAll: { group: 'Timeline', label: 'Select all keys in this editor', keys: ['Ctrl+KeyA'], in: ['studio'] },
  cut: { group: 'Timeline', label: 'New shot at the playhead with the selected camera', keys: ['Ctrl+KeyB'], in: ['studio'] },
  bakeTake: { group: 'Timeline', label: 'Bake the selected take to keyframes', keys: ['KeyB'], in: ['studio'] },
  fitTimeline: { group: 'Timeline', label: 'Fit the whole timeline', keys: ['Shift+KeyZ'], in: ['studio'] },
  zoomTimelineIn: { group: 'Timeline', label: 'Zoom the timeline in at the playhead', keys: ['Equal', 'NumpadAdd'], in: ['studio'], repeat: true },
  zoomTimelineOut: { group: 'Timeline', label: 'Zoom the timeline out', keys: ['Minus', 'NumpadSubtract'], in: ['studio'], repeat: true },
  editorCamera: { group: 'Timeline', label: 'Camera editor', keys: ['Digit1'], in: ['studio'] },
  editorMotion: { group: 'Timeline', label: 'Motion editor', keys: ['Digit2'], in: ['studio'] },
  editorLook: { group: 'Timeline', label: 'Look editor', keys: ['Digit3'], in: ['studio'] },
  graph: { group: 'Timeline', label: 'Switch Dope Sheet / Graph Editor', keys: ['Tab'], in: ['studio'] },

  /* ── viewport studio ── */
  cameraView: { group: 'Viewport', label: 'Camera view / free viewport', keys: ['Numpad0', 'Digit0'], in: ['studio'], bar: true },
  ortho: { group: 'Viewport', label: 'Perspective / orthographic', keys: ['Numpad5', 'Digit5'], in: ['studio'] },
  focus: { group: 'Viewport', label: 'Focus on the selection', keys: ['KeyF', 'NumpadDecimal', 'Period'], in: ['studio'], bar: true },
  alignCamera: { group: 'Viewport', label: 'Move the camera to this view', keys: ['Ctrl+Alt+Numpad0', 'Ctrl+Alt+Digit0'], in: ['studio'] },
  fly: { group: 'Viewport', label: 'Fly the shot camera', keys: ['KeyV'], in: ['studio'] },
  moveTool: { group: 'Viewport', label: 'Move tool', keys: ['KeyG'], in: ['studio'] },
  toolShelf: { group: 'Viewport', label: 'Left toolbar', keys: ['KeyT'], in: ['studio'] },
  onion: { group: 'Viewport', label: 'Onion skin: pose before and after', keys: ['KeyO'], in: ['studio'] },
  flyMove: { group: 'Viewport', label: 'Fly forward, left, back, right', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['terbang'], hold: true, bar: true },
  flyUp: { group: 'Viewport', label: 'Fly up', keys: ['KeyE'], in: ['terbang'], hold: true, bar: true },
  flyDown: { group: 'Viewport', label: 'Fly down', keys: ['KeyQ'], in: ['terbang'], hold: true, bar: true },
  flyFast: { group: 'Viewport', label: 'Fly faster', keys: ['Shift'], in: ['terbang'], hold: true, bar: true },

  droneMove: { group: 'Drone', label: 'Fly forward, left, back, right', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['drone'], hold: true, bar: true },
  droneUp: { group: 'Drone', label: 'Climb', keys: ['KeyE'], in: ['drone'], hold: true, bar: true },
  droneDown: { group: 'Drone', label: 'Descend', keys: ['KeyQ'], in: ['drone'], hold: true, bar: true },
  droneBoost: { group: 'Drone', label: 'Faster', keys: ['Shift'], in: ['drone'], hold: true, bar: true },
  droneLock: { group: 'Drone', label: 'Lock the aim on what is in the middle, or let go', keys: ['KeyC'], in: ['drone'], bar: true },
  droneFeel: { group: 'Drone', label: 'Next feel: Cine, Normal, Sport', keys: ['KeyX'], in: ['drone'], bar: true },

  /* ── playtest ── */
  playPanel: { group: 'Playtest', label: 'Show or hide the right panel', keys: ['KeyP'], in: ['playtest'] },
  slowmo: { group: 'Playtest', label: 'Slow motion', keys: ['KeyT'], in: ['playtest'] },
  control: { group: 'Playtest', label: 'Switch control: person, horse, vehicle', keys: ['KeyV'], in: ['jalan', 'kuda', 'kendaraan', 'kereta'], bar: true },
  interact: { group: 'Playtest', label: 'Mount or dismount (horse, car, train)', keys: ['KeyE'], in: ['jalan', 'kuda', 'kendaraan', 'kereta'], bar: true },
  inputLog: { group: 'Playtest', label: 'Input log', keys: ['F8'], in: ['playtest'] },

  walk: { group: 'On Foot', label: 'Walk (arrow keys also work)', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['jalan'], hold: true, bar: true },
  run: { group: 'On Foot', label: 'Run', keys: ['Shift'], in: ['jalan'], hold: true, bar: true },
  jump: { group: 'On Foot', label: 'Jump / climb', keys: ['Space'], in: ['jalan'], hold: true, bar: true },
  crouch: { group: 'On Foot', label: 'Crouch', keys: ['KeyC'], in: ['jalan'], bar: true },
  sneak: { group: 'On Foot', label: 'Sneak', keys: ['KeyX'], in: ['jalan'], bar: true },
  sit: { group: 'On Foot', label: 'Sit', keys: ['KeyF'], in: ['jalan'], bar: true },
  lean: { group: 'On Foot', label: 'Lean', keys: ['KeyR'], in: ['jalan'], bar: true },
  whistle: { group: 'On Foot', label: 'Call the horse', keys: ['KeyH'], in: ['jalan', 'kuda'], bar: true },
  autoRoam: { group: 'On Foot', label: 'Horse walks on its own', keys: ['KeyG'], in: ['jalan', 'kuda'] },
  horseFall: { group: 'On Foot', label: 'Drop the horse (ragdoll test)', keys: ['KeyK'], in: ['jalan', 'kuda'] },

  ride: { group: 'Riding', label: 'Steer the horse', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['kuda'], hold: true, bar: true },
  pace: { group: 'Riding', label: 'Speed up (tap repeatedly)', keys: ['Shift'], in: ['kuda'], hold: true, bar: true },
  brake: { group: 'Riding', label: 'Brake / reverse', keys: ['KeyQ'], in: ['kuda'], hold: true, bar: true },
  horseJump: { group: 'Riding', label: 'Jump / rear up', keys: ['Space'], in: ['kuda'], hold: true, bar: true },

  drive: { group: 'Vehicles', label: 'Throttle, steer, brake', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['kendaraan'], hold: true, bar: true },
  handbrake: { group: 'Vehicles', label: 'Handbrake', keys: ['Space'], in: ['kendaraan'], hold: true, bar: true },
  bedUp: { group: 'Vehicles', label: 'Raise the truck bed', keys: ['KeyB'], in: ['kendaraan'], hold: true },
  bedDown: { group: 'Vehicles', label: 'Lower the truck bed / open the bucket', keys: ['KeyN'], in: ['kendaraan'], hold: true },
  bucket: { group: 'Vehicles', label: 'Bucket digs', keys: ['KeyM'], in: ['kendaraan'], hold: true },
  boom: { group: 'Vehicles', label: 'Boom down and up', keys: ['KeyI', 'KeyK'], in: ['kendaraan'], hold: true },
  swing: { group: 'Vehicles', label: 'Swing the excavator cab', keys: ['KeyJ', 'KeyL'], in: ['kendaraan'], hold: true },
  stick: { group: 'Vehicles', label: 'Excavator arm', keys: ['KeyU', 'KeyO'], in: ['kendaraan'], hold: true },

  throttle: { group: 'Train', label: 'Throttle', keys: ['KeyW'], in: ['kereta'], hold: true, bar: true },
  trainBrake: { group: 'Train', label: 'Brake / reverse', keys: ['KeyS'], in: ['kereta'], hold: true, bar: true },
  emergency: { group: 'Train', label: 'Emergency brake', keys: ['Space'], in: ['kereta'], hold: true, bar: true },
  cruise: { group: 'Train', label: 'Hold speed', keys: ['KeyC'], in: ['kereta'], bar: true },
  trainWhistle: { group: 'Train', label: 'Whistle', keys: ['KeyH'], in: ['kereta'], bar: true },

  freeMove: { group: 'Playtest Free Camera', label: 'Fly', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], in: ['bebas'], hold: true, bar: true },
  freeUp: { group: 'Playtest Free Camera', label: 'Up', keys: ['KeyE'], in: ['bebas'], hold: true, bar: true },
  freeDown: { group: 'Playtest Free Camera', label: 'Down', keys: ['KeyQ'], in: ['bebas'], hold: true, bar: true },
  freeFast: { group: 'Playtest Free Camera', label: 'Faster', keys: ['Shift'], in: ['bebas'], hold: true, bar: true },

  /* ── lab ── */
  posePlay: { group: 'Pose Lab', label: 'Play / pause', keys: ['Space'], in: ['pose'], bar: true },
  poseBack: { group: 'Pose Lab', label: 'Back 0.02 seconds', keys: ['ArrowLeft'], in: ['pose'], repeat: true, bar: true },
  poseNext: { group: 'Pose Lab', label: 'Forward 0.02 seconds', keys: ['ArrowRight'], in: ['pose'], repeat: true, bar: true },
  poseRestart: { group: 'Pose Lab', label: 'Restart', keys: ['KeyR'], in: ['pose'], bar: true },
  poseFocus: { group: 'Pose Lab', label: 'Focus on the character', keys: ['KeyF'], in: ['pose'], bar: true },
  poseRate1: { group: 'Pose Lab', label: 'Speed 0.1×', keys: ['Digit1'], in: ['pose'] },
  poseRate2: { group: 'Pose Lab', label: 'Speed 0.2×', keys: ['Digit2'], in: ['pose'] },
  poseRate3: { group: 'Pose Lab', label: 'Speed 0.5×', keys: ['Digit3'], in: ['pose'] },
  poseRate4: { group: 'Pose Lab', label: 'Normal speed', keys: ['Digit4'], in: ['pose'] },
});

export type ShortcutId = keyof typeof SHORTCUTS;
export const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];

/** Gerakan mouse, hanya untuk daftar pintasan. */
export const GESTURES: Array<{ group: string; keys: string; label: string }> = [
  { group: 'Timeline', keys: 'Alt + scroll', label: 'Zoom time at the cursor, down to 3 frames' },
  { group: 'Timeline', keys: 'Shift + scroll', label: 'Scroll time sideways' },
  { group: 'Timeline', keys: 'Scroll', label: 'Scroll the rows' },
  { group: 'Timeline', keys: 'Ctrl + scroll', label: 'Zoom the values (Graph Editor) or time (Dope Sheet)' },
  { group: 'Timeline', keys: 'Middle-drag', label: 'Pan the view' },
  { group: 'Timeline', keys: 'Drag empty space', label: 'Select several keys. Shift adds to the selection' },
  { group: 'Timeline', keys: 'Shift while dragging', label: 'Release or use snapping for a moment' },
  { group: 'Viewport', keys: 'Middle / right-drag', label: 'Orbit the view. Without a three-button mouse: Alt + drag' },
  { group: 'Viewport', keys: 'Scroll', label: 'Dolly, or fly speed' },
  { group: 'Drone', keys: 'Mouse', label: 'Turn and tilt the camera. Esc lets go of the mouse' },
  { group: 'Drone', keys: 'Scroll', label: 'Top speed' },
  { group: 'Number Fields', keys: 'Drag left or right', label: 'Change the value. Shift = fine, Ctrl = by steps' },
  { group: 'Number Fields', keys: 'Backspace over a field', label: 'Reset to the default value' },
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
      if (RESERVED.has(k)) out.push(`${a}: ${k} belongs to the browser`);
      if (A.hold && /^(Ctrl|Alt)/.test(k)) out.push(`${a}: ${k} must not be held`);
    }
    for (const b of SHORTCUT_IDS.slice(i + 1)) {
      const B = SHORTCUTS[b], same = A.keys.filter((k) => B.keys.includes(k));
      if (same.length && clash(A, B)) out.push(`${a} and ${b} both use ${same.join(', ')}`);
    }
  });
  return out;
}

/* ───────── tulisan di layar ───────── */

const NAMES: Record<string, string> = {
  Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', BracketLeft: '[', BracketRight: ']', Slash: '/', Period: '.', Equal: '+', Minus: '-',
  Numpad0: 'Num 0', Numpad5: 'Num 5', NumpadDecimal: 'Num .', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', Delete: 'Del', Escape: 'Esc',
};
const keyName = (chord: string) =>
  chord === 'Shift+Slash' ? '?' : chord.split('+').map((p) => NAMES[p] ?? p.replace(/^(Key|Digit)/, '')).join('+');

/** Tulisan tombol: `Ctrl+Z`, `Spasi`, `W A S D`. */
export function keyLabel(id: ShortcutId, all = false): string {
  const { keys, hold } = SHORTCUTS[id];
  if (hold) return keys.map(keyName).join(' ');
  return all ? keys.map(keyName).join(' or ') : keyName(keys[0]);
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
