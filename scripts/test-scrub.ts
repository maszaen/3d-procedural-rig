/** Menggeser angka: tanpa jarak kosong di batas, tidak liar, dan halus di nilai kecil.   npm test scrub */
import assert from 'node:assert/strict';
import { nice, notch, nudge, perPixel, reach, Scrub, type ScrubScale } from '../src/studio/ui/scrub';

/** Geser `px` piksel dengan kecepatan tertentu (piksel per milidetik), dikabarkan tiap 8 ms. */
const drag = (s: Scrub, px: number, speed: number, scale: ScrubScale, t0 = 0) => {
  const per = Math.max(1, Math.round(speed * 8)), n = Math.round(Math.abs(px) / per);
  let v = s.at;
  for (let i = 1; i <= n; i++) v = s.move(Math.sign(px) * per, t0 + i * 8, scale);
  return v;
};
const SCALES: Record<string, ScrubScale & { at: number }> = {
  focal: { min: 5, max: 240, step: 0.1, at: 35 },
  fokus: { min: 0.5, max: 180, step: 0.01, at: 3 },
  aperture: { min: 0, max: 16, step: 0.01, soft: 0.5, at: 3 },
  blur: { min: 0, max: 0.95, step: 0.005, at: 0.3 },
  ev: { min: -2.5, max: 2.5, step: 0.01, at: 0 },
  persen: { min: 0, max: 100, step: 0.1, at: 40 },
  frame: { min: 0, max: 1197, step: 1, at: 500 },
  jumlah: { min: 1, max: 5, step: 1, at: 2 },
  posisi: { min: -40, max: 40, step: 0.01, free: true, perPx: 0.01, at: 7 },
};

for (const [name, { at, ...scale }] of Object.entries(SCALES)) {
  const range = scale.max - scale.min;
  if (!scale.free) {
    // Lewat jauh dari batas, lalu berbalik sedikit: nilainya langsung ikut.
    for (const dir of [1, -1]) {
      const s = new Scrub(at, 0), end = dir > 0 ? scale.max : scale.min;
      assert.equal(drag(s, dir * 9000, 3, scale), end, `${name} sampai batas`);
      const back = Math.round(drag(s, -dir * 4, 0.5, scale, 1e5) / scale.step) * scale.step;
      assert.ok((end - back) * dir > 0, `${name}: berbalik arah harus langsung mengubah nilai, dapat ${back}`);
    }
    // Sapuan biasa 100 piksel tidak pernah menghabiskan rentang, kecuali isinya cuma beberapa angka bulat.
    const s = new Scrub(at, 0), moved = Math.abs(drag(s, 100, 0.8, scale) - at);
    assert.ok(moved > 0 && (range / scale.step < 20 || moved < range * 0.16), `${name}: 100 piksel mengubah ${moved} dari ${range}`);
  }
  // Pelan lebih teliti daripada cepat.
  const slow = Math.abs(drag(new Scrub(at, 0), 60, 0.12, scale) - at), fast = Math.abs(drag(new Scrub(at, 0), 60, 4, scale) - at);
  assert.ok(slow < fast * (perPixel(at, scale) > scale.step / 4 ? 0.6 : 0.95) || range / scale.step < 20, `${name}: pelan ${slow}, cepat ${fast}`);
  assert.ok(nudge(at, scale) >= scale.step, `${name}: satu langkah`);
}

/* Makin kecil nilainya makin halus: lensa 24 mm tidak secepat 200 mm, aperture dekat 0 bisa per 0,01. */
assert.ok(perPixel(24, SCALES.focal) < 0.09 && perPixel(200, SCALES.focal) > 0.5);
assert.ok(perPixel(0, SCALES.aperture) < 0.002 && perPixel(3, SCALES.aperture) < 0.012);
const f = new Scrub(35, 0);
drag(f, 300, 1, SCALES.focal);
drag(f, -300, 1, SCALES.focal, 5000);
assert.ok(Math.abs(f.at - 35) < 0.5, `bolak-balik kembali ke tempatnya: ${f.at}`);

/* Kursor yang dipindah sistem bukan gerakan tangan, sapuan cepat yang sungguhan tetap dihitung. */
const jump = new Scrub(35, 0);
drag(jump, 24, 0.4, SCALES.focal);
const before = jump.at;
assert.equal(jump.move(700, 72, SCALES.focal), before, 'lompatan 700 piksel dalam 8 ms diabaikan');
assert.ok(jump.move(200, 172, SCALES.focal) > before + 10, 'layar tersendat 100 ms: gerakan tangannya tetap dihitung');
const flick = new Scrub(35, 0);
for (const [i, dx] of [6, 22, 60, 110, 170, 190].entries()) flick.move(dx, i * 16, SCALES.focal);
assert.ok(flick.at > 120, `sapuan cepat sampai ${flick.at.toFixed(0)} mm`);
assert.deepEqual([0.017, 0.9, 3, 74, 0.1, 5].map(nice).map((v) => +v.toFixed(4)), [0.01, 0.5, 2, 50, 0.1, 5]);

/* Batasnya bertambah selama diseret (film memanjang): tetap bisa terus. */
const grow = new Scrub(95, 0);
drag(grow, 400, 1, { min: 0, max: 100, step: 1 });
assert.ok(drag(grow, 100, 1, { min: 0, max: 200, step: 1 }, 1e4) > 110, 'batas baru langsung berlaku');

/* Bilangan bulat tidak jadi lamban saat digeser pelan. Satu klik panah = satu frame, Ctrl+seret = kisi bulat. */
assert.equal(reach(0, 16), 1);
assert.equal(reach(0, 1), 0.5);
assert.equal(perPixel(2, SCALES.jumlah), 1 / 16);
assert.deepEqual([nudge(500, SCALES.frame), nudge(35, SCALES.focal), nudge(7, SCALES.posisi), nudge(0, SCALES.aperture)].map((v) => +v.toFixed(3)), [1, 1, 0.1, 0.01]);
assert.deepEqual([notch(0.5, { min: 0, max: 1, step: 0.01 }), notch(35, SCALES.focal), notch(0, { min: -60, max: 60, step: 0.05 })].map((v) => +v.toFixed(3)), [0.05, 5, 5]);
/* Rentang raksasa dengan langkah kecil tetap teliti. */
assert.ok(perPixel(0, { min: -1000, max: 1000, step: 0.01 }) <= 0.08);
console.log(`geser ok: ${Object.keys(SCALES).length} jenis slider`);
