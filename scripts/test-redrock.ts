/** Uji geometri rangka untuk film, bukan verifikasi kapasitas struktur nyata.
 * Tiap simpul bebas berputar. Dua persamaan kesetimbangan, X dan Y, per simpul.
 * Gunakan titik yang juga dipakai mesh untuk mengecek rank dan arah reaksi. */
import assert from 'node:assert/strict';
import { parker } from '../src/sim/redrockTruss';
import { REDROCK_V6 as bridge } from '../src/sim/redrockReach';

const { lower, upper, bars, pitch } = parker();
const nodes = [...new Set([...lower, ...upper])];
const n = nodes.length * 2;
assert.equal(lower.length, 9);
assert.equal(upper[0], lower[0]);
assert.equal(upper.at(-1), lower.at(-1));
assert.equal(lower[0].x, -bridge.pier);
assert.equal(lower.at(-1)!.x, bridge.pier);
assert.equal(bars.length + 3, n);
assert.ok(upper.slice(1, -1).every((p) => p.y - bridge.deck > 7));
const left = n - 2,
  right = n - 1;
const system = Array.from({ length: n }, () => new Float64Array(n));
bars.forEach(({ a, b }, i) => {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  assert.ok(len > 0);
  for (const [p, direction] of [
    [a, 1],
    [b, -1],
  ] as const) {
    const j = nodes.indexOf(p) * 2;
    system[j][i] = (direction * dx) / len;
    system[j + 1][i] = (direction * dy) / len;
  }
});
// Sendi kiri menahan X dan Y, rol kanan hanya Y.
system[0][n - 3] = system[1][left] = system[2 * lower.length - 1][right] = 1;
function solve(load: number[]) {
  const a = system.map((row, i) => [...row, i % 2 ? (load[(i - 1) / 2] ?? 0) : 0]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let j = k + 1; j < n; j++) if (Math.abs(a[j][k]) > Math.abs(a[p][k])) p = j;
    assert.ok(Math.abs(a[p][k]) > 1e-9, 'mekanisme bebas pada kolom ' + k);
    [a[k], a[p]] = [a[p], a[k]];
    const pivot = a[k][k];
    for (let j = k; j <= n; j++) a[k][j] /= pivot;
    for (let i = 0; i < n; i++)
      if (i !== k) {
        const factor = a[i][k];
        for (let j = k; j <= n; j++) a[i][j] -= factor * a[k][j];
      }
  }
  const f = a.map((row) => row[n]);
  system.forEach((row, i) => {
    const residual = row.reduce((sum, v, j) => sum + v * f[j], 0) - (i % 2 ? (load[(i - 1) / 2] ?? 0) : 0);
    assert.ok(Math.abs(residual) < 1e-8);
  });
  return f;
}
// Beban merata 1 kN/m pada satu sisi. Kedua simpul ujung menerima setengah panel.
const distributed = lower.map((_, i) => (i === 0 || i === lower.length - 1 ? pitch / 2 : pitch));
const f = solve(distributed);
assert.ok(Math.abs(f[left] - bridge.pier) < 1e-8 && Math.abs(f[right] - bridge.pier) < 1e-8);
bars.forEach(({ role }, i) => {
  if (role === 'upper' || role === 'end') assert.ok(f[i] < 0);
  if (role === 'lower') assert.ok(f[i] > 0);
});
// Beban satuan bergerak melintasi semua gelagar lantai, termasuk kasus tak simetris.
for (const point of lower) {
  const forces = solve(lower.map((p) => +(p === point)));
  const fraction = (point.x + bridge.pier) / (bridge.pier * 2);
  assert.ok(Math.abs(forces[left] - (1 - fraction)) < 1e-8 && Math.abs(forces[right] - fraction) < 1e-8);
}
console.log(nodes.length, 'simpul,', bars.length, 'batang, rank', n, 'reaksi', f[left].toFixed(2), f[right].toFixed(2), 'kN');
