/** Kurva Graph Editor: titik sisipan tidak mengubah bentuk, gagang ikut titiknya, dan gagang bisa dihapus lalu dikembalikan.
 *  npm test curves */
import assert from 'node:assert/strict';
import { CURVE_PRESETS, evalCurve, makeCurve, type BezierTuple, type CurveSpec } from '../src/studio/curves';
import { bezierOf, dragPoints, noHandle, setHandles, splitCurve, type Channel, type ChannelSource, type PointRef } from '../src/studio/timeline/channels';

/* Belah di mana pun, kurvanya tetap sama. */
const near = (a: number, b: number, tol: number, text: string) => assert.ok(Math.abs(a - b) <= tol, `${text}: ${a} seharusnya ${b}`);
const shapes: CurveSpec[] = [
  ...CURVE_PRESETS.map((p) => makeCurve(p.id)),
  ...([[0, 0, 1, 1], [0, 0, 0.4, 1.6], [0.9, -0.8, 0.1, 1.9], [0.5, 2.5, 0.5, -1.5], [0.95, 0, 0.05, 1]] as BezierTuple[]).map((bezier): CurveSpec => ({ preset: 'custom', bezier })),
];
for (const c of shapes) for (const t of [0.04, 0.25, 0.5, 0.71, 0.97]) {
  const [left, right] = splitCurve(c, t), mid = evalCurve(t, c);
  for (let i = 0; i <= 60; i++) {
    const at = i / 60, want = evalCurve(at, c);
    if (c.preset === 'hold' && at >= 1) continue;
    const got = at < t ? mid * evalCurve(at / t, left) : mid + (1 - mid) * evalCurve((at - t) / (1 - t), right);
    // Ruas tanpa tinggi (nilai di titik belah sama dengan ujungnya) tidak bisa menyimpan lengkungnya.
    if (Math.abs(at < t ? mid : 1 - mid) < 1e-3) continue;
    near(got, want, 2e-3, `${c.preset} ${c.bezier} dibelah di ${t}, waktu ${at.toFixed(2)}`);
  }
}
assert.equal(splitCurve(makeCurve('hold'), 0.5)[1].preset, 'hold');
assert.equal(splitCurve(makeCurve('linear'), 0.5)[0].preset, 'linear');

/* Sumber tiruan: satu kanal, titiknya disimpan apa adanya. */
function fake(points: Array<[number, number]>, curves: CurveSpec[]): { source: () => ChannelSource; ch: Channel } {
  const ch: Channel = { id: 'x', label: 'X', group: 'X', color: '#fff', unit: '', points: points.map(([f, v], i) => ({ id: `k${i}`, f, v })), curves };
  const value = (f: number) => {
    const i = Math.max(0, ch.points.findIndex((p, n) => f >= p.f && f < (ch.points[n + 1]?.f ?? Infinity))), a = ch.points[i], b = ch.points[i + 1];
    return b ? a.v + (b.v - a.v) * evalCurve((f - a.f) / (b.f - a.f), ch.curves[i]!) : a.v;
  };
  const source: ChannelSource = {
    channels: [ch],
    sample: (ids, frames) => ids.map(() => frames.map(value)),
    drag(refs) {
      const start = refs.map((r) => ({ ...ch.points.find((p) => p.id === r.id)! }));
      return { move: (df, dv) => start.forEach((s) => Object.assign(ch.points.find((p) => p.id === s.id)!, { f: s.f + df, v: s.v + dv('x') })), refs: () => refs };
    },
    setCurve: (refs, curve) => refs.forEach((r) => (ch.curves[ch.points.findIndex((p) => p.id === r.id)] = structuredClone(curve))),
    add() {}, insert: () => null, remove() {},
  };
  return { source: () => source, ch };
}
const slope = (s: ChannelSource, f: number) => { const [[a, b]] = s.sample(['x'], [f, f + 0.01]); return (b - a) / 0.01; };
const mid: PointRef = { ch: 'x', id: 'k1' };

/* Titik di tengah kurva yang dibelah lalu diseret: kiri dan kanannya tetap menyambung mulus. */
{
  const [l, r] = splitCurve(makeCurve('cubicInOut'), 0.5), { source, ch } = fake([[0, 0], [50, 5], [100, 10]], [l, r, makeCurve('linear')]);
  const before = slope(source(), 49.9);
  near(before, slope(source(), 50.05), 0.02, 'sebelum diseret');
  dragPoints(source, [mid]).move(0, () => 4);
  assert.equal(ch.points[1].v, 9);
  near(slope(source(), 49.9), before, 0.03, 'kemiringan kiri sesudah diseret');
  near(slope(source(), 50.05), before, 0.03, 'kemiringan kanan sesudah diseret');
  dragPoints(source, [mid]).move(12, () => 0);
  near(slope(source(), 61.9), before, 0.03, 'digeser ke samping, kiri');
  near(slope(source(), 62.05), before, 0.03, 'digeser ke samping, kanan');
}
/* Easing bernama tetap easing itu. */
{
  const { source, ch } = fake([[0, 0], [50, 5], [100, 10]], [makeCurve('cubicOut'), makeCurve('expoOut'), makeCurve('linear')]);
  dragPoints(source, [mid]).move(5, () => 3);
  assert.deepEqual(ch.curves.map((c) => c!.preset), ['cubicOut', 'expoOut', 'linear']);
}

/* Gagang: hapus satu sisi, hapus keduanya, kembalikan. */
{
  const { source, ch } = fake([[0, 0], [50, 5], [100, 10]], [makeCurve('cubicInOut'), makeCurve('cubicInOut'), makeCurve('linear')]);
  setHandles(source(), [mid], false, 1);
  assert.ok(noHandle(bezierOf(source(), ch, 0)!, 1) && !noHandle(bezierOf(source(), ch, 0)!, 0), 'hanya gagang masuk yang hilang');
  assert.equal(ch.curves[1]!.preset, 'cubicInOut', 'sisi kanan tidak tersentuh');
  setHandles(source(), [mid, { ch: 'x', id: 'k0' }, { ch: 'x', id: 'k2' }], false);
  for (let f = 0; f <= 100; f += 5) near(source().sample(['x'], [f])[0][0], f / 10, 1e-3, 'tanpa gagang kurvanya lurus');
  setHandles(source(), [mid], true);
  assert.ok(!noHandle(bezierOf(source(), ch, 0)!, 1) && !noHandle(bezierOf(source(), ch, 1)!, 0), 'gagangnya kembali');
  assert.ok(noHandle(bezierOf(source(), ch, 0)!, 0), 'gagang titik lain tidak ikut kembali');
}
console.log(`ok   ${shapes.length} bentuk kurva dibelah di 5 tempat, titik diseret, gagang dihapus dan dikembalikan`);
