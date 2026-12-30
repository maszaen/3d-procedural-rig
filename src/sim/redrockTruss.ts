import { REDROCK_V6 as bridge } from './redrockReach';

export type Joint = { x: number; y: number };
export type Bar = { a: Joint; b: Joint; role: 'end' | 'upper' | 'lower' | 'post' | 'tie' };

// Satuan meter dari tengah dek. Sumbu batang bertemu di simpul, termasuk kaki batang ujung.
// Rangka Parker sederhana. Satu sendi tetap dan satu rol untuk pemuaian sepanjang jembatan.
export function parker() {
  const panels = 8,
    pitch = (2 * bridge.pier) / panels;
  const lower = Array.from({ length: panels + 1 }, (_, i) => ({ x: i * pitch - bridge.pier, y: bridge.deck - 0.72 }));
  const upper = lower.map((p, i) => {
    const step = Math.min(i, panels - i);
    return step === 0 ? p : { x: p.x, y: p.y + [0, 9.25, 10.95, 11.95, 12.25][step] };
  });
  const bars: Bar[] = [];
  for (let i = 0; i < panels; i++) {
    const end = i === 0 || i === panels - 1;
    bars.push({ a: lower[i], b: lower[i + 1], role: 'lower' }, { a: upper[i], b: upper[i + 1], role: end ? 'end' : 'upper' });
    if (i) bars.push({ a: lower[i], b: upper[i], role: 'post' });
    if (!end) {
      const left = i < panels / 2;
      bars.push({ a: upper[left ? i : i + 1], b: lower[left ? i + 1 : i], role: 'tie' });
    }
  }
  return { lower, upper, bars, pitch };
}
