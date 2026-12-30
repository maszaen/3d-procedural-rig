/**
 * Tepi Sungai Redrock: batu di garis air, bongkah yang setengah tertanam di lereng, alang-alang, semak, dan pohon di bibirnya.
 * Batunya bentuk yang sama dengan semua batu di map (src/assets/rocks.ts), tumbuhannya dari src/assets/plants.ts.
 */
import type { Kit } from './kit';
import { mulberry32 } from './mathx';
import { bush, tree } from './props';
import { REDROCK_V6 as bridge, REACH, channelAt, reachHeight, rimAt } from './redrockReach';

/** Yang harus tetap lapang: pangkal jembatan, pilar, dan jalan menuju kedua ujungnya. */
const open = (x: number, z: number, pad = 0) =>
  Math.abs(z - bridge.z) < 9 + pad && (Math.abs(Math.abs(x - bridge.x) - bridge.pier) < 5 + pad || Math.abs(x - bridge.x) > 44 - pad);

export function buildRedrockBanks(k: Kit) {
  // Area ini dikosongkan dari benda map lama. Isinya sendiri ditulis di atasnya.
  const cleared = k.clear;
  k.clear = [];
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(1887), side = () => (rnd() < 0.5 ? -1 : 1);
  const stone = (x: number, z: number, size: number, sink: number) =>
    k.rock(rnd() < 0.62 ? 'soil' : rnd() < 0.7 ? 'rock' : 'rockDark', x, reachHeight(x, z) - size * sink, z, size * (1 + rnd() * 0.5), size * (0.62 + rnd() * 0.25), size * (1 + rnd() * 0.45), rnd() * 6.3);

  // Garis air: kerikil sampai bongkah sebesar kursi, makin jarang makin jauh dari air.
  for (let i = 0; i < 1050; i++) {
    const z = REACH.z0 + 20 + rnd() * 183, a = channelAt(z), s = side(), away = rnd() ** 2 * 7 - 1.2, x = a.center + s * (a.half + away);
    if (open(x, z, -2)) continue;
    stone(x, z, 0.09 + rnd() ** 3 * (away > 2 ? 0.95 : 0.62), 0.12);
  }
  // Lereng: longsoran bergerombol, satu yang besar dengan pecahannya di bawahnya.
  for (let i = 0; i < 78; i++) {
    const z = REACH.z0 + 24 + rnd() * 178, a = channelAt(z), s = side(), [west, east] = rimAt(z), wide = s < 0 ? a.center - a.half - west : east - a.center - a.half;
    if (wide < 5) continue;
    const u = 0.14 + rnd() * 0.72, x = a.center + s * (a.half + wide * u);
    if (open(x, z, 1)) continue;
    const big = 0.55 + rnd() ** 2 * 1.25;
    stone(x, z, big, 0.3);
    for (let j = 0; j < 4 + rnd() * 5; j++) {
      const px = x - s * rnd() * 3.4, pz = z + (rnd() - 0.5) * 4.2;
      if (!open(px, pz)) stone(px, pz, big * (0.14 + rnd() * 0.36), 0.2);
    }
  }
  // Bibir air terjun: bongkah besar yang menjepit alirannya di kedua sisi.
  for (const [x, z, size] of [[167.4, 51.6, 1.7], [170.6, 53.2, 2.3], [173.6, 51.2, 2.0], [168.2, 55.4, 1.5], [176.4, 49.6, 1.9], [165.6, 54.2, 0.9], [145.2, 53.4, 1.3], [142.4, 52.4, 1.8], [139.6, 54, 1.5], [146.8, 55.8, 0.8]] as const) stone(x, z, size, 0.28);

  // Alang-alang berumpun tepat di garis air, hanya di teluk yang arusnya pelan.
  for (let i = 0; i < 34; i++) {
    const z = REACH.z0 + 22 + rnd() * 150, s = side(), a = channelAt(z);
    for (let j = 0; j < 7 + rnd() * 7; j++) {
      const pz = z + (rnd() - 0.5) * 3.6, b = channelAt(pz), x = b.center + s * (b.half + rnd() * 1.1 - 0.35);
      if (!open(x, pz, 1)) k.plant('reed', x, Math.max(reachHeight(x, pz), a.level - 0.35) - 0.05, pz, 0.95 + rnd() * 0.75, i * 17 + j * 3.1);
    }
  }
  // Semak: di sela longsoran, dan lebih rapat di bibirnya.
  for (let i = 0; i < 300; i++) {
    const z = REACH.z0 + 18 + rnd() * 184, a = channelAt(z), s = side(), [west, east] = rimAt(z), rim = s < 0 ? west : east, wide = Math.abs(rim - a.center) - a.half;
    if (wide < 4) continue;
    const u = rnd() < 0.55 ? 0.82 + rnd() * 0.42 : 0.25 + rnd() * 0.6, x = a.center + s * (a.half + wide * u);
    if (open(x, z, 2) || (x > 207 && z > -62)) continue;
    bush(k, x, reachHeight(x, z), z, 0.32 + rnd() * 0.62, rnd() < (x > bridge.x ? 0.6 : 0.3));
  }
  // Pohon di bibir timur: jarang, karena sesudahnya gurun. Bibir barat menyambung hutan kota yang sudah ada.
  for (let z = -118; z < 6; z += 5 + rnd() * 6) {
    const x = rimAt(z)[1] + 1.8 + rnd() * 4.5;
    if (x > 208 || k.terrain.collideCircle(x, z, 1.8).hit) continue;
    tree(k, x, z, 0.72 + rnd() * 0.5, rnd() < 0.45, rnd());
  }
  for (let z = -112; z < 8; z += 4 + rnd() * 5) {
    const x = rimAt(z)[0] - 1.6 - rnd() * 5;
    if (x < 96 || k.terrain.collideCircle(x, z, 1.8).hit) continue;
    tree(k, x, z, 0.75 + rnd() * 0.55, rnd() < 0.5, rnd());
  }
  k.clear = cleared;
}
