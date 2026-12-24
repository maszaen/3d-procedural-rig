/** Kabar untuk layar pembuka aplikasi desktop: project, map, lalu gambar pertama. Jendelanya baru muncul setelah selesai. */
import { desktop } from '../desktop';
import type { Engine } from '../sim/engine';
import type { RigmoSession } from './rigmoSession';

export function reportBoot(session: RigmoSession, engine: Engine): () => void {
  const app = desktop();
  if (!app) return () => undefined;
  let open = false, calm = 0, far = 0, last = '', first = 0;
  void session.ready.finally(() => (open = true));
  const timer = setInterval(() => {
    const { active, label, progress } = engine.loading, drawn = engine.renderer.info.render.frame;
    // Map pertama bisa disusul map milik project. Selesai kalau sudah tenang, bukan begitu yang pertama habis.
    if (!open || active) calm = 0;
    else if (!calm++) first = drawn;
    // Tunggu beberapa gambar jadi. Viewport yang memang diam tidak ditunggu lebih dari dua detik.
    const done = calm > 4 && (drawn >= first + 3 || calm > 34);
    far = Math.max(far, !open ? 0.12 : active ? 0.18 + progress * 0.77 : 0.97);
    const text = !open ? 'Opening the project' : active ? label || 'Loading the map' : 'Drawing the first frame', key = `${text}|${far.toFixed(2)}`;
    if (key !== last) app.boot(text, far);
    last = key;
    if (!done) return;
    clearInterval(timer);
    // Dua bingkai lagi supaya yang pertama terlihat sudah halaman jadi, bukan halaman yang masih memuat.
    requestAnimationFrame(() => requestAnimationFrame(() => app.boot('Ready', 1)));
  }, 60);
  return () => clearInterval(timer);
}
