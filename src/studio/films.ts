/**
 * films.ts — Tiga scene jadi "Pelana Emas" di kota koboi (peta town).
 * Scene ditulis dengan Take: posisi aktor dilacak sehingga arah pandang, gerak kamera, dan fokus lensa
 * dihitung dari posisi karakter, bukan angka lepas.
 */
import type { Expression } from '../sim/face';
import { bakeRagdollClip } from '../sim/ragdollBaker';
import { buildTerrain } from '../sim/world';
import { CAST, type Gesture } from './cast';
import { FPS, lineFrames, ragdollFrames, type Actor, type Film, type Lens, type SceneKey, type Shot, type V3 } from './scene';

const rad = Math.PI / 180;
/**
 * Aperture per jenis shot. Tidak ada batas keras; pakai preset ini sebagai patokan.
 * Aturan: saat satu karakter di-highlight, karakter lain di belakang/depannya boleh blur,
 * tapi tetap harus bisa dikenali (siluet, warna baju, dan topi masih terbaca). Jangan sampai lebur jadi noda.
 */
const APERTURE = {
  /** crane / establishing: semua tajam */
  establish: 0,
  /** wide, tracking */
  wide: 2,
  /** medium, two-shot */
  medium: 4,
  /** close-up dan over-the-shoulder */
  close: 8,
  /** extreme close-up mata */
  ecu: 12,
};
/** Tinggi pusat kepala karakter skala 1 di atas tanah (pinggul 0.948 + badan + leher + jari-jari kepala). */
const HEAD_Y = 1.536;
interface State { x: number; z: number; y: number; heading: number; scale: number }
interface Acting { pose: Gesture; expression: Expression; look?: string | V3 }
interface Lensing { aperture?: number; roll?: number; exposure?: number }

class Take {
  private actors: Actor[] = [];
  private keys: SceneKey[] = [];
  private n = 0;
  private st = new Map<string, State>();
  private acting = new Map<string, Acting>();
  constructor(readonly title: string, readonly minimum: number, readonly exposure = 0) {}
  private id() { return 'k' + ++this.n; }

  cast(id: string, x: number, z: number, heading: number | string, a: Partial<Acting> & { y?: number } = {}) {
    const look = CAST.find((c) => c.id === id)!;
    const y = a.y ?? 0;
    this.st.set(id, { x, z, y, heading: 0, scale: look.scale });
    const h = typeof heading === 'string' ? this.headingTo(id, heading) : heading;
    this.st.get(id)!.heading = h;
    this.actors.push({ id, character: id, name: look.name, x, z, ...(y ? { y } : {}), heading: h, pose: 'idle', expression: 'neutral', left: 0, right: 0, head: 0 });
    this.act(0, id, { pose: a.pose ?? 'idle', expression: a.expression ?? 'neutral', look: a.look });
    return this;
  }
  /** Titik kepala aktor saat ini (dunia). */
  head(id: string, dy = 0): V3 {
    const s = this.st.get(id)!;
    return [s.x, s.y + HEAD_Y * s.scale + dy, s.z];
  }
  private headingTo(id: string, target: string | V3) {
    const s = this.st.get(id)!, p = typeof target === 'string' ? this.head(target) : target;
    return Math.atan2(p[0] - s.x, p[2] - s.z) / rad;
  }
  /** Pose + ekspresi + arah pandang. Field yang tidak diisi mewarisi pose sebelumnya. */
  act(frame: number, id: string, a: Partial<Acting>) {
    const prev = this.acting.get(id) ?? { pose: 'idle', expression: 'neutral' };
    const next: Acting = { ...prev, ...a };
    this.acting.set(id, next);
    const look = next.look === undefined ? undefined : typeof next.look === 'string' ? this.head(next.look, -0.04) : next.look;
    const key: SceneKey = { kind: 'pose', id: this.id(), frame, actor: id, pose: next.pose, expression: next.expression, left: 0, right: 0, head: 0,
      ...(look ? { overrides: { head: { lookAt: look, weight: 0.85 } } } : {}) };
    this.keys = this.keys.filter((k) => !(k.kind === 'pose' && k.actor === id && k.frame === frame));
    this.keys.push(key);
    return this;
  }
  /** Dialog. Mengembalikan frame akhir subtitle agar baris berikutnya mudah diurutkan. */
  say(frame: number, id: string, text: string, a?: Partial<Acting>) {
    if (a) this.act(frame, id, a);
    this.keys.push({ kind: 'line', id: this.id(), frame, actor: id, text });
    return frame + lineFrames(text);
  }
  private place(frame: number, id: string) {
    const s = this.st.get(id)!;
    this.keys = this.keys.filter((k) => !(k.kind === 'move' && k.actor === id && k.frame === frame));
    this.keys.push({ kind: 'move', id: this.id(), frame, actor: id, x: s.x, z: s.z, ...(s.y ? { y: s.y } : {}), heading: s.heading });
  }
  /** Diam di tempat sampai `start`, lalu berjalan menghadap arah laju dan tiba di `end`. */
  walk(id: string, start: number, end: number, x: number, z: number, y?: number) {
    const s = this.st.get(id)!;
    this.place(start, id);
    s.heading = Math.atan2(x - s.x, z - s.z) / rad;
    s.x = x; s.z = z;
    if (y !== undefined) s.y = y;
    this.place(end, id);
    return this;
  }
  /** Berputar di tempat menghadap sudut atau aktor lain. */
  turn(id: string, start: number, end: number, toward: number | string | V3) {
    const s = this.st.get(id)!;
    this.place(start, id);
    s.heading = typeof toward === 'number' ? toward : this.headingTo(id, toward);
    this.place(end, id);
    return this;
  }
  /** Kamera 2.39:1 dengan fokus manual tepat di target; `to` membuat gerak kamera sampai cut berikutnya. */
  cam(frame: number, label: string, shot: Shot & Lensing, to?: Shot) {
    const dist = Math.hypot(...shot.eye.map((v, i) => v - shot.target[i]));
    const lens: Lens = { projection: 'perspective', roll: shot.roll ?? 0, aperture: shot.aperture ?? APERTURE.medium, focusDist: dist, autoFocus: false,
      aspect: '2.39:1', letterbox: true, exposure: shot.exposure ?? this.exposure };
    this.keys.push({ kind: 'camera', id: this.id(), frame, label, eye: shot.eye, target: shot.target, fov: shot.fov, lens, ...(to ? { to } : {}) });
    return this;
  }
  /** Sudut kamera relatif arah hadap aktor: az 0 = tepat di depan wajah, positif = ke kiri karakter. */
  orbit(id: string, az: number, dist: number, dy: number, fov: number, aim = 0): Shot {
    const s = this.st.get(id)!, h = this.head(id), a = (s.heading + az) * rad;
    return { eye: [h[0] + Math.sin(a) * dist, h[1] + dy, h[2] + Math.cos(a) * dist], target: [h[0], h[1] + aim, h[2]], fov };
  }
  /** Two-shot dari samping garis pandang a→b (side 1 = sisi kiri a). shift menggeser bidikan ke arah b (0..1). */
  two(a: string, b: string, dist: number, dy: number, fov: number, side = 1, shift = 0.5): Shot {
    const p = this.head(a), q = this.head(b);
    const dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz), px = dz / len * side, pz = -dx / len * side;
    const m: V3 = [p[0] + dx * shift, (p[1] + q[1]) / 2, p[2] + dz * shift];
    return { eye: [m[0] + px * dist, m[1] + dy, m[2] + pz * dist], target: [m[0], m[1] - 0.12, m[2]], fov };
  }
  /** Over-the-shoulder: kamera di belakang bahu `from`, membidik wajah `to`. side 1 = bahu kanan. */
  ots(from: string, to: string, fov = 30, side = 1, back = 1.05): Shot {
    const a = this.head(from), b = this.head(to);
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const eye: V3 = [a[0] - ux * back - uz * 0.5 * side, a[1] + 0.02, a[2] - uz * back + ux * 0.5 * side];
    return { eye, target: [b[0], b[1] - 0.06, b[2]], fov };
  }
  /** Lompatan prosedural ringan di timeline (tanpa bake). */
  jump(frame: number, id: string, height = 0.36, toX?: number, toZ?: number) {
    const s = this.st.get(id)!;
    if (toX !== undefined && toZ !== undefined) {
      s.heading = Math.atan2(toX - s.x, toZ - s.z) / rad;
      s.x = toX; s.z = toZ;
    }
    this.keys.push({ kind: 'jump', id: this.id(), frame, actor: id, height, ...(toX !== undefined ? { toX, toZ } : {}) });
    return this;
  }
  /** Bake ragdoll + revive deterministik ke dalam keyframe film & perbarui posisi berdiri akhir aktor! */
  bakedRagdoll(frame: number, id: string, impulse: V3, includeRevive = true) {
    const s = this.st.get(id)!;
    const terrain = buildTerrain('town');
    const baked = bakeRagdollClip({
      terrain,
      startX: s.x,
      startZ: s.z,
      startY: s.y || terrain.heightAt(s.x, s.z, 0),
      headingDeg: s.heading,
      impulse,
      includeRevive,
      fps: FPS,
    });
    s.x = baked.endPlacement.x;
    s.z = baked.endPlacement.z;
    s.y = baked.endPlacement.y;
    s.heading = baked.endPlacement.heading;
    this.keys.push({ kind: 'ragdoll', id: this.id(), frame, actor: id, impulse, includeRevive, baked });
    return frame + baked.durationFrames;
  }
  /** Durasi minimal `minimum`, diperpanjang bila keyframe atau subtitle terakhir lewat dari situ. */
  build(): Film {
    const end = Math.max(...this.keys.map((k) => k.frame + (k.kind === 'line' ? lineFrames(k.text) : k.kind === 'ragdoll' ? ragdollFrames(k) : 0)));
    return { version: 1, map: 'town', title: this.title, duration: Math.max(this.minimum, end + FPS), actors: this.actors, keys: this.keys };
  }
}
const s = (sec: number) => Math.round(sec * FPS);

/* ───────────── Scene 1: Peternakan — pelana untuk Clara ───────────── */
function ranch(): Film {
  const t = new Take('Pelana untuk Clara', s(46));
  t.cast('hank', -119.8, -3.0, 35, { expression: 'smile' })
    .cast('clara', -118.8, -1.6, 215, { expression: 'neutral' })
    .cast('abe', -101.5, 1.2, -90, { expression: 'shock' });
  t.turn('clara', 0, 1, 'hank');
  t.turn('hank', 0, 1, 'clara');
  t.act(0, 'hank', { look: 'clara', pose: 'idle' }).act(0, 'clara', { look: 'hank' });

  // Pembuka: crane turun dari atas peternakan ke dua karakter di depan lumbung.
  t.cam(0, 'Establishing · crane', { eye: [-104, 9, 9], target: [-119, 1, -2], fov: 40, aperture: APERTURE.establish },
    { eye: [-113.2, 2.1, 2.6], target: [-118.7, 1.35, -2.0], fov: 32 });
  let f = s(5.5);
  t.cam(f, 'Two-shot', { ...t.two('hank', 'clara', 4.6, 0.05, 30), aperture: APERTURE.medium }, { ...t.two('hank', 'clara', 3.9, 0.02, 28) });
  f = t.say(f, 'hank', 'Kulit sapi pilihan, dijahit tangan. Tiga minggu kukerjakan.', { pose: 'talk', expression: 'smile' });
  t.act(f - 6, 'hank', { pose: 'idle' });
  t.cam(f, 'OTS Hank ke Clara', { ...t.ots('hank', 'clara', 24, -1), aperture: APERTURE.close });
  t.act(f, 'clara', { expression: 'excited', pose: 'cheer' });
  f = t.say(f + 4, 'clara', 'Hank... ini pelana terbaik yang pernah kulihat!');
  t.act(f, 'clara', { pose: 'idle', expression: 'smile' });
  t.cam(f, 'OTS Clara ke Hank', { ...t.ots('clara', 'hank', 24, 1), aperture: APERTURE.close },
    { ...t.ots('clara', 'hank', 20, 1, 0.6) });
  t.act(f, 'hank', { pose: 'tip', expression: 'smirk' });
  f = t.say(f + 4, 'hank', 'Untuk Bintang. Kuda tercepat di lembah ini.');
  t.act(f, 'hank', { pose: 'idle', expression: 'smile' });

  // Abe datang berlari dari arah gerbang.
  const run0 = f - s(1.5);
  t.walk('abe', run0, run0 + s(5.2), -116.8, -0.6);
  t.cam(f, 'Abe datang · wide', { eye: [-121.6, 1.5, 2.2], target: [-110, 1.3, 0], fov: 34, aperture: APERTURE.wide },
    { eye: [-121.2, 1.5, 1.9], target: [-116.8, 1.3, -0.8], fov: 30 });
  const abeIn = run0 + s(5.2);
  t.act(f + s(0.6), 'clara', { look: [-108, 1.4, 0.5], expression: 'surprise' });
  t.act(f + s(0.8), 'hank', { look: [-108, 1.4, 0.5], expression: 'focus' });
  f = t.say(f + s(1.6), 'abe', 'Clara! Hank! Gawat!', { pose: 'wave' });
  t.turn('abe', abeIn, abeIn + 10, 'clara');
  f = Math.max(f, abeIn + 6);
  t.act(f, 'clara', { look: 'abe', pose: 'idle' }).act(f, 'hank', { look: 'abe' }).act(f, 'abe', { pose: 'idle', look: 'clara', expression: 'shock' });
  t.turn('clara', f, f + 12, 'abe');
  t.cam(f, 'Tiga orang · medium', { ...t.orbit('clara', 15, 4.2, 0.1, 30, -0.3), aperture: APERTURE.wide });
  f = t.say(f + 6, 'clara', 'Abe? Kenapa lari-lari begitu?', { expression: 'surprise' });
  t.cam(f, 'CU Abe · push-in', { ...t.orbit('abe', -20, 2.1, -0.05, 26), aperture: APERTURE.close }, { ...t.orbit('abe', -20, 1.35, -0.06, 24) });
  f = t.say(f + 3, 'abe', 'Black Jack kembali. Aku melihatnya di jalan tambang!', { pose: 'point', expression: 'sad' });
  t.act(f, 'abe', { pose: 'idle' });
  t.cam(f, 'CU Hank · reaksi', { ...t.orbit('hank', 30, 1.7, -0.02, 24), aperture: APERTURE.close });
  f = t.say(f + 4, 'hank', 'Bandit itu? Dia yang mencuri kuda-kuda kita tahun lalu.', { expression: 'angry', pose: 'fold', look: 'abe' });
  t.cam(f, 'Clara memutuskan · low angle', { ...t.orbit('clara', 12, 2.0, -0.55, 28, -0.05), aperture: APERTURE.medium },
    { ...t.orbit('clara', 12, 1.55, -0.5, 26, -0.02) });
  t.act(f, 'clara', { expression: 'focus', pose: 'hips', look: undefined });
  t.turn('clara', f, f + 14, 90);
  f = t.say(f + 6, 'clara', 'Kalau begitu Sheriff Walt harus tahu. Sekarang juga.');
  t.act(f, 'clara', { pose: 'idle' });
  t.walk('clara', f + 4, f + s(4.5), -110, 0.4);
  t.act(f, 'hank', { look: 'clara', expression: 'focus', pose: 'idle' }).act(f, 'abe', { look: 'clara' });
  t.cam(f, 'Penutup · wide', { eye: [-123.5, 2.0, 3.6], target: [-115, 1.2, -0.5], fov: 36, aperture: APERTURE.wide },
    { eye: [-123.5, 3.2, 4.8], target: [-110, 1.2, 0], fov: 40 });
  return t.build();
}

/* ───────────── Scene 2: Saloon — tamu tak diundang ───────────── */
function saloon(): Film {
  const F = 0.3; // lantai papan saloon dan boardwalk
  const t = new Take('Tamu Tak Diundang', s(50), 0.35);
  t.cast('moe', -16.8, 13.2, 90, { y: F, look: [-14.5, 1.3, 13.2] })
    .cast('rosa', -8.9, 10.6, -120, { y: F, expression: 'smile' })
    .cast('doc', -11.3, 12.6, 60, { y: F, expression: 'smile' })
    .cast('jack', -12.5, 6.6, 0, { y: F });
  t.turn('rosa', 0, 1, 'doc').turn('doc', 0, 1, 'rosa');
  t.act(0, 'rosa', { look: 'doc', pose: 'talk' }).act(0, 'doc', { look: 'rosa', pose: 'fold' });

  t.cam(0, 'Interior · dolly', { eye: [-7.4, 2.4, 16.4], target: [-12, 1.1, 11], fov: 44, aperture: APERTURE.establish },
    { eye: [-8.2, 2.0, 15.0], target: [-10.6, 1.25, 11.2], fov: 38 });
  let f = s(4);
  f = t.say(f, 'rosa', 'Malam yang tenang, Doc. Mau satu lagu lagi?');
  t.act(f, 'rosa', { pose: 'idle' });
  t.cam(f, 'OTS Rosa ke Doc', { ...t.ots('rosa', 'doc', 26, 1), aperture: APERTURE.close });
  f = t.say(f + 3, 'doc', 'Satu lagi, Rosa. Lalu aku pulang.', { pose: 'talk' });
  t.act(f, 'doc', { pose: 'idle' });

  // Pintu terbuka: Jack masuk, semua menoleh.
  t.walk('jack', f - s(0.5), f + s(4.5), -14.6, 12.05);
  t.cam(f, 'Pintu · Jack masuk', { eye: [-15.6, 1.2, 14.6], target: [-12.6, 1.5, 8.6], fov: 34, aperture: APERTURE.medium, roll: -4 },
    { eye: [-15.8, 1.55, 15.0], target: [-14.6, 1.75, 12.05], fov: 30 });
  t.act(f + s(0.6), 'rosa', { look: [-12.5, 1.5, 9], expression: 'shock', pose: 'idle' });
  t.act(f + s(0.9), 'doc', { look: [-12.5, 1.5, 9], expression: 'surprise' });
  t.act(f + s(1.2), 'moe', { look: [-12.8, 1.5, 9.5], expression: 'shock' });
  const jackIn = f + s(4.5);
  t.turn('jack', jackIn, jackIn + 14, 'rosa');
  t.act(jackIn, 'moe', { look: 'jack', expression: 'sad' }).act(jackIn, 'rosa', { look: 'jack' }).act(jackIn, 'doc', { look: 'jack' });
  f = jackIn + 8;
  t.cam(f, 'Jack · low angle', { ...t.orbit('jack', -20, 2.0, -0.5, 30, -0.1), aperture: APERTURE.medium, roll: 3, exposure: 0.35 });
  f = t.say(f, 'jack', 'Lagunya berhenti dulu, Nona.', { expression: 'smirk', look: 'rosa' });
  t.cam(f, 'CU Rosa', { ...t.orbit('rosa', 10, 1.6, 0, 22), aperture: APERTURE.close });
  t.act(f, 'rosa', { expression: 'sad', pose: 'fold' });
  t.act(f + s(1.6), 'rosa', { expression: 'focus' });
  f += s(2.2);
  t.turn('jack', f - 10, f + 6, 'moe');
  t.act(f, 'jack', { look: 'moe', pose: 'idle' });
  t.cam(f, 'OTS Jack ke Moe', { ...t.ots('jack', 'moe', 24, -1), aperture: APERTURE.close });
  f = t.say(f + 4, 'moe', 'Kami tidak cari masalah, Tuan.', { pose: 'shrug', expression: 'sad' });
  t.act(f, 'moe', { pose: 'idle' });
  t.cam(f, 'CU Jack · push-in', { ...t.orbit('jack', -15, 1.9, 0, 24), aperture: APERTURE.close },
    { ...t.orbit('jack', -15, 1.2, -0.02, 22) });
  f = t.say(f + 4, 'jack', 'Kopi hitam. Lalu bilang pada sheriff kalian...', { expression: 'angry', pose: 'draw' });
  f = t.say(f, 'jack', 'Aku menunggunya di jalan utama. Tengah hari.', { expression: 'smirk' });
  t.cam(f, 'CU Moe', { ...t.orbit('moe', 15, 1.5, 0, 22), aperture: APERTURE.close });
  f = t.say(f + 2, 'moe', 'B-baik, Tuan.', { expression: 'shock', pose: 'fold' });
  t.act(f, 'jack', { pose: 'tip', expression: 'smirk' });
  t.walk('jack', f + 10, f + s(4.2), -12.5, 7.0);
  t.act(f + 10, 'jack', { pose: 'idle', look: undefined });
  t.cam(f, 'Jack keluar · wide', { eye: [-7.6, 2.0, 15.8], target: [-12.8, 1.2, 10], fov: 40, aperture: APERTURE.wide });
  t.act(f + s(1), 'rosa', { look: [-12.5, 1.5, 8.5], pose: 'idle', expression: 'focus' });
  t.act(f + s(1), 'doc', { look: [-12.5, 1.5, 8.5] });
  f += s(4.2);
  t.turn('rosa', f, f + 10, 'doc');
  t.act(f, 'rosa', { look: 'doc' }).act(f + 6, 'doc', { look: 'rosa' });
  t.cam(f, 'OTS Doc ke Rosa', { ...t.ots('doc', 'rosa', 26, -1), aperture: APERTURE.close });
  f = t.say(f + 6, 'rosa', 'Doc, cari Walt. Cepat.', { pose: 'point', expression: 'angry' });
  t.act(f, 'rosa', { pose: 'idle' });
  t.cam(f, 'CU Doc', { ...t.orbit('doc', 20, 1.6, 0, 22), aperture: APERTURE.close });
  f = t.say(f + 3, 'doc', 'Aku pergi sekarang.', { expression: 'focus', pose: 'tip' });
  return t.build();
}

/* ───────────── Scene 3: Jalan utama — tengah hari ───────────── */
function noon(): Film {
  const t = new Take('Tengah Hari', s(62));
  t.cast('walt', 37.5, -9.4, 180, { y: 0.3 })
    .cast('eli', 38.6, -9.2, 180, { y: 0.3 })
    .cast('billy', 29, -2, 90, { expression: 'excited' })
    .cast('jack', 48, -1.2, -90, { pose: 'hips', expression: 'smirk' })
    .cast('clara', 30, 5.5, 120)
    .cast('hank', 29, 6.2, 120)
    .cast('abe', 28.2, 5.0, 120);
  // Walt dan Eli keluar dari kantor sheriff.
  t.walk('walt', 6, s(3), 37.4, -6.6).walk('eli', 14, s(3.3), 38.8, -6.9);
  t.cam(0, 'Jalan utama · wide', { eye: [26, 3.4, 4], target: [40, 1.2, -5], fov: 40, aperture: APERTURE.establish },
    { eye: [31, 2.0, 1.5], target: [38, 1.4, -6.5], fov: 34 });
  t.walk('billy', s(2), s(5), 36.6, -5.4);
  t.turn('walt', s(3), s(3.5), [36.6, 1.2, -5.4]);
  t.act(s(4), 'walt', { look: 'billy' });
  let f = s(5.2);
  t.turn('billy', f - 4, f + 4, 'walt');
  t.act(f, 'billy', { look: 'walt' });
  t.cam(f, 'Billy · high angle ke anak', { ...t.orbit('billy', 25, 1.8, 0.35, 28, -0.05), aperture: APERTURE.close });
  f = t.say(f, 'billy', 'Sheriff! Black Jack menunggu di jalan!', { pose: 'point', expression: 'excited' });
  t.act(f, 'billy', { pose: 'idle', expression: 'focus' });
  t.cam(f, 'Walt · low angle', { ...t.orbit('walt', -25, 1.9, -0.45, 28, -0.04), aperture: APERTURE.close });
  f = t.say(f + 3, 'walt', 'Terima kasih, Billy. Sekarang masuk ke dalam.', { pose: 'tip', expression: 'focus' });
  t.act(f, 'walt', { pose: 'idle' });
  t.walk('billy', f, f + s(3), 32, 6.8);
  t.act(f, 'eli', { look: 'walt', expression: 'shock' });
  t.cam(f, 'OTS Walt ke Eli', { ...t.ots('walt', 'eli', 26, -1), aperture: APERTURE.close });
  t.act(f + 4, 'walt', { look: 'eli' });
  f = t.say(f + 6, 'eli', 'Perlu kupanggil bantuan, Walt?', { pose: 'talk' });
  t.act(f, 'eli', { pose: 'idle' });
  t.cam(f, 'OTS Eli ke Walt', { ...t.ots('eli', 'walt', 26, 1), aperture: APERTURE.close });
  f = t.say(f + 3, 'walt', 'Tidak perlu. Ini urusanku.', { expression: 'smirk' });

  // Walt berjalan ke tengah jalan. Kamera dolly di sampingnya.
  t.walk('walt', f + 4, f + s(4.5), 39.5, -1.2, 0);
  t.cam(f, 'Tracking Walt', { eye: [34.4, 1.45, -6.4], target: [37.5, 1.75, -6.4], fov: 32, aperture: APERTURE.medium },
    { eye: [35.0, 1.3, -1.0], target: [39.4, 1.45, -1.2], fov: 30 });
  f += s(4.5);
  t.turn('walt', f, f + 14, 90);
  t.act(f, 'walt', { look: 'jack', expression: 'focus' }).act(f, 'jack', { look: 'walt' });
  // Standoff ala western: wide sejajar jalan, lalu close-up mata bergantian.
  t.cam(f, 'Standoff · wide', { eye: [43.8, 0.55, 3.8], target: [43.8, 1.2, -1.2], fov: 46, aperture: APERTURE.establish });
  f += s(2.5);
  t.cam(f, 'Jack · over-shoulder', { ...t.ots('walt', 'jack', 20, 1, 0.9), aperture: APERTURE.medium });
  f = t.say(f + 3, 'jack', 'Lama sekali, Sheriff.', { expression: 'smirk' });
  t.cam(f, 'Walt · close-up', { ...t.orbit('walt', -8, 1.6, -0.02, 18, 0.02), aperture: APERTURE.close },
    { ...t.orbit('walt', -8, 1.2, -0.02, 15, 0.02) });
  f = t.say(f + 3, 'walt', 'Kau mencuri kuda di kota ini, Jack. Hari ini kau masuk sel.', { expression: 'angry' });
  t.cam(f, 'Mata Jack · ECU', { ...t.orbit('jack', 0, 1.1, 0, 12, 0.04), aperture: APERTURE.ecu });
  f = t.say(f + 3, 'jack', 'Coba saja.', { expression: 'angry' });
  t.cam(f, 'Tangan · siap cabut', { eye: [45.8, 0.85, -2.6], target: [47.6, 0.9, -1.4], fov: 26, aperture: APERTURE.close });
  t.act(f + 4, 'jack', { pose: 'draw' });
  t.act(f + 10, 'walt', { pose: 'draw' });
  f += s(2.4);
  t.cam(f, 'Mata Walt · ECU', { ...t.orbit('walt', 0, 1.1, 0, 12, 0.04), aperture: APERTURE.ecu });
  f += s(1.6);

  // Clara, Hank, dan Abe muncul di belakang Jack.
  t.walk('clara', f - s(4), f + s(1), 45.4, 2.0).walk('hank', f - s(4), f + s(1.3), 47.6, 2.6).walk('abe', f - s(4), f + s(1.5), 49.8, 1.6);
  t.turn('clara', f + s(1), f + s(1.4), 'jack').turn('hank', f + s(1.3), f + s(1.7), 'jack').turn('abe', f + s(1.5), f + s(1.9), 'jack');
  t.cam(f, 'Bala bantuan', { eye: [43.0, 1.3, -3.6], target: [47.4, 1.3, 1.4], fov: 34, aperture: APERTURE.medium });
  f = t.say(f + s(1.6), 'clara', 'Dia tidak sendirian, Jack.', { pose: 'hips', expression: 'focus', look: 'jack' });
  t.act(f - 10, 'hank', { pose: 'fold', expression: 'angry', look: 'jack' }).act(f - 10, 'abe', { expression: 'smirk', look: 'jack' });
  t.act(f, 'jack', { look: 'clara', expression: 'shock', pose: 'idle' });
  t.cam(f, 'Jack terkepung', { ...t.orbit('jack', 20, 2.2, 0.1, 26), aperture: APERTURE.close });
  t.act(f + s(1.2), 'jack', { look: 'walt', expression: 'surprise', pose: 'handsUp' });
  f = t.say(f + s(1.4), 'jack', 'Baik, baik! Aku menyerah!');
  t.act(f, 'walt', { pose: 'idle', expression: 'smile' });
  t.walk('eli', f - s(3), f + s(1), 41.4, -2.8, 0);
  t.turn('eli', f + s(1), f + s(1.3), 'walt');
  t.act(f + s(1.2), 'eli', { look: 'walt', expression: 'excited' });
  t.cam(f, 'Walt dan Eli', { ...t.orbit('walt', 50, 3.0, 0, 30, -0.2), aperture: APERTURE.medium });
  t.act(f, 'walt', { look: 'eli' });
  f = t.say(f + s(1.4), 'walt', 'Eli, siapkan sel nomor dua.', { pose: 'point' });
  t.act(f, 'walt', { pose: 'idle' });
  f = t.say(f + 2, 'eli', 'Siap, Sheriff!', { pose: 'cheer' });
  t.act(f, 'eli', { pose: 'idle' });
  t.walk('billy', f - s(2), f + s(1.5), 38.0, 1.6);
  t.act(f + s(1.5), 'billy', { pose: 'cheer', expression: 'smile', look: 'walt' });
  t.cam(f, 'Penutup · crane naik', { eye: [35.5, 1.4, 1.8], target: [42, 1.2, -0.5], fov: 38, aperture: APERTURE.wide },
    { eye: [33.5, 6.5, -0.5], target: [43, 0.8, -0.8], fov: 46 });
  return t.build();
}

/* ───────────── Scene 4: Stunt Jalan Utama — Lompat Prosedural & Baked Ragdoll ───────────── */
function stuntShowdown(): Film {
  const t = new Take('Tumbukan Tengah Jalan', s(22));
  t.cast('walt', 39.2, -1.2, 90, { expression: 'focus' })
    .cast('jack', 45.2, -1.2, -90, { expression: 'smirk', pose: 'draw' })
    .cast('hank', 41.8, 2.2, 165, { expression: 'angry' });
  t.act(0, 'walt', { look: 'jack' }).act(0, 'jack', { look: 'walt' }).act(0, 'hank', { look: 'jack' });

  t.cam(0, 'Wide · pembuka', { eye: [36.8, 1.9, 3.6], target: [43.2, 1.25, -1.0], fov: 38, aperture: APERTURE.wide },
    { eye: [38.2, 1.55, 2.4], target: [43.8, 1.2, -1.1], fov: 34 });

  let f = s(1.2);
  f = t.say(f, 'jack', 'Kau terlambat, Sheriff!', { expression: 'angry', pose: 'draw' });

  // Walt berlari maju dan melompat realistis melewati rintangan rendah (procedural JumpKey tanpa bake!)
  t.walk('walt', f - 8, f + s(2.2), 43.2, -1.2);
  t.jump(f + 8, 'walt', 0.38, 42.4, -1.2);

  // Hank menerjang dari samping; tepat saat benturan, Jack terjungkal dalam Baked Ragdoll + Revive!
  t.walk('hank', f - 6, f + s(1.5), 44.5, -0.6);
  const hitFrame = f + s(1.5);
  t.cam(hitFrame - 6, 'Impak Ragdoll · medium', { eye: [42.6, 1.4, 3.2], target: [46.2, 0.95, -1.4], fov: 36, aperture: APERTURE.medium },
    { eye: [44.0, 1.25, 2.6], target: [47.0, 0.85, -1.5], fov: 32 });

  const stoodUpFrame = t.bakedRagdoll(hitFrame, 'jack', [5.6, 0.35, -1.8], true);
  t.act(hitFrame + 4, 'hank', { pose: 'hips', expression: 'smirk' });
  t.act(hitFrame + 8, 'walt', { pose: 'draw', expression: 'focus', look: 'jack' });

  // Begitu Jack selesai revive & berdiri kembali, kamera close-up dan Jack menyerah!
  f = stoodUpFrame + 4;
  t.turn('jack', f, f + 12, 'walt');
  t.cam(f - 6, 'Bangkit dari Ragdoll', { ...t.orbit('jack', 22, 2.4, 0.05, 28), aperture: APERTURE.close });
  f = t.say(f + 4, 'jack', 'Aduh... tulangku. Aku menyerah!', { pose: 'handsUp', expression: 'shock', look: 'walt' });
  t.cam(f - 6, 'Penutup · bertiga', { eye: [40.2, 2.2, 3.5], target: [45.8, 1.2, -1.2], fov: 38, aperture: APERTURE.wide });
  t.say(f + 2, 'walt', 'Bawa dia ke sel, Hank.', { pose: 'point', expression: 'smile' });
  return t.build();
}

export const FILMS = [
  { id: 'ranch', title: 'Pelana untuk Clara', place: 'Peternakan', logline: 'Hank menyerahkan pelana buatannya, lalu Abe datang membawa kabar buruk.', build: ranch },
  { id: 'saloon', title: 'Tamu Tak Diundang', place: 'Saloon', logline: 'Black Jack masuk ke saloon dan menantang sheriff.', build: saloon },
  { id: 'noon', title: 'Tengah Hari', place: 'Jalan utama', logline: 'Sheriff Walt menghadapi Jack di depan kantor sheriff.', build: noon },
  { id: 'stunt', title: 'Tumbukan Tengah Jalan', place: 'Jalan utama · Stunt', logline: 'Walt melompat prosedural, Jack terpental dalam Baked Ragdoll lalu bangkit menyerah.', build: stuntShowdown },
] as const;
