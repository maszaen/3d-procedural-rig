/**
 * Yang sedang dipegang mouse: slider, key di timeline, gizmo. Pekerjaan yang bisa ditunda (menyimpan project, menyegarkan
 * seluruh halaman) menunggu sampai dilepas, supaya jedanya tidak pernah jatuh di tengah geseran.
 */
let target: Element | null = null;

/** Elemen yang sedang ditekan, null kalau tangan lepas. */
export const inHand = (): Element | null => target;

if (typeof window !== 'undefined') {
  const drop = () => void (target = null);
  window.addEventListener('pointerdown', (e) => void (target = e.target as Element), true);
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, drop, true);
  // Tombolnya dilepas di luar jendela: ketahuan begitu mouse kembali. Saat kursor dikunci lepasnya selalu dikabarkan,
  // dan ada browser yang menyelipkan gerakan palsu tanpa tombol.
  window.addEventListener('pointermove', (e) => target && !e.buttons && !document.pointerLockElement && drop(), { capture: true, passive: true });
}
