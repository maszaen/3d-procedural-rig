/**
 * Kunci · pasar di sekeliling kereta: siapa mengerjakan apa, di mana. Semuanya berjalan terus menurut jam film, jadi di shot
 * mana pun latarnya hidup. Kesibukannya dari `rigmo/studio/acting/activities`, di sini hanya orang dan letaknya.
 */
import type { Fruit } from 'rigmo/assets/fair';
import { strawBale } from 'rigmo/assets/fair';
import { Fairground } from 'rigmo/assets/fairground';
import { crate } from 'rigmo/assets/handProps';
import type { P3 } from 'rigmo/assets/toy';
import { waterBarrel } from 'rigmo/assets/westProps';
import { balloonSeller, banjoPlayer, barrelRoller, candySeller, clapper, dancers, gossip, greeter, hawker, henChase, hoopRunners, hopper, juggler, jumpRope, ladderCarrier, launderer, nailer, oldFriends, reacher, seesawKids, stiltWalker, sweeper, tag, toasting, tosser } from 'rigmo/studio/acting/activities';
import { Crowd, type Folk } from 'rigmo/studio/acting/crowd';
import { stage } from './panggung';
import { candy } from './sela';

/** Yang dekat menoleh ke kandang saat ada bunyi keras. Musiknya sepuluh frame per ketukan. */
const crowd = new Crowd(stage, { focus: [0.3, 1.9, 0], loud: ['gong', 'tabrakan', 'banting', 'petok perang', 'gerombolan', 'jerit'], beat: 10 });
const who = (id: string, look: string, scale: number, seed: number, wear: Folk['wear']): Folk => ({ id: `pasar_${id}`, look, scale, seed, wear });
const kid = (id: string, scale: number, seed: number, wear: Folk['wear']) => who(id, 'billy', scale, seed, wear);

/* ── Utara, di belakang kereta: lapak, banjo, dansa ── */
juggler(crowd, who('jeruk', 'btr_ellis', 1.02, 21, { shirt: '#4f9d6b', trim: '#e9d9b0' }), { x: -1.75, z: -4.75 });
clapper(crowd, who('pembeli', 'ww_lizzie', 0.95, 22, { shirt: '#4f86c6', trim: '#f2d27a', pants: '#4f86c6' }), { x: -2.75, z: -4.1, yaw: 118 });
banjoPlayer(crowd, who('banjo', 'btr_murphy', 1, 23, { shirt: '#d9803a', trim: '#3a5f8a' }), { x: 3.7, z: -5, yaw: -14 });
dancers(crowd, [who('tari_a', 'clara', 0.95, 24, { shirt: '#e0a63a', trim: '#7d3b5c', pants: '#7d3b5c' }), who('tari_b', 'eli', 1, 25, { shirt: '#3f7fc4', trim: '#4a3328' })], { x: 2.2, z: -5.7 });
balloonSeller(crowd, who('balon', 'vance', 1.04, 26, { shirt: '#3f6fb0', trim: '#e2483d' }), { x: 7.35, z: -4.85, yaw: -28 });
reacher(crowd, kid('anak_balon', 0.68, 27, { shirt: '#f0c23c', trim: '#c23b2c', hair: '#3a2720' }), { x: 6.6, z: -4.5, yaw: 60, target: [7.4, 3, -4.8] });
sweeper(crowd, who('sapu', 'btr_don', 0.98, 28, { shirt: '#8c5fa8', trim: '#e9d9b0' }), { x: 0.4, z: -6.7 });
gossip(crowd, [
  { ...who('gosip_a', 'bloom_ruth', 0.95, 29, { shirt: '#c25b8a', pants: '#c25b8a' }), x: -5.0, z: -4.3, yaw: 74 },
  { ...who('gosip_b', 'rosa', 0.95, 30, { shirt: '#3f8f86', pants: '#3f8f86', trim: '#f5d27a' }), x: -4.25, z: -4.35, yaw: -66 },
]);
hoopRunners(crowd, [kid('simpai_0', 0.72, 33, { shirt: '#e2483d', trim: '#f7e3a0', hair: '#b8743a' }), kid('simpai_1', 0.66, 34, { shirt: '#59a5d8', trim: '#f7e3a0', hair: '#2e2523', skin: '#c98d66' })],
  { points: [[-8.8, 0, -3.65], [0, 0, -3.6], [8.6, 0, -3.65], [9.6, 0, -6], [7.4, 0, -8.1], [0, 0, -8], [-7.6, 0, -8.1], [-9.6, 0, -6]] });

/* ── Di ujung jalan: dua kawan lama bertemu, dan anak yang melompat di antara mereka ── */
oldFriends(crowd, [{ ...who('kawan_a', 'eli', 1.02, 41, { shirt: '#3f8f86', trim: '#4a3328' }), x: -11, z: -1.6, yaw: 122 }, { ...who('kawan_b', 'hank', 1, 42, { shirt: '#c25b8a', trim: '#f5d27a' }), x: -10.2, z: -2.3, yaw: -52 }]);
hopper(crowd, kid('anak_lompat', 0.68, 43, { shirt: '#4a8fe0', trim: '#f7e3a0', hair: '#5a3a24' }), { x: -10.5, z: 2.4, yaw: 100 });

/* ── Yang lewat di jalan belakang ── */
henChase(crowd, who('kakek', 'abe', 0.94, 36, { shirt: '#c94f3d', trim: '#4a3328' }), { id: 'pasar_ayam', seed: 6, x: 0, z: -7 }, { points: [[-8.4, 0, -6.9], [-2, 0, -7.2], [4, 0, -6.9], [9, 0, -7.4], [7, 0, -11], [3, 0, -13], [-2, 0, -12.4], [-4, 0, -9.4]] });
ladderCarrier(crowd, who('tangga', 'btr_lee', 1.02, 38, { shirt: '#5b8f4a', trim: '#f2c14e' }), { start: 17, points: [[-13, 0, -6.15], [0, 0, -6.1], [13, 0, -6.15], [14, 0, -6.6], [13, 0, -7.0], [0, 0, -7.6], [-13, 0, -7.0], [-14, 0, -6.6]] });
nailer(crowd, who('palu', 'hank', 1, 39, { shirt: '#e0a63a', trim: '#3f7fc4' }), { x: 7.2, z: -6.9 });
greeter(crowd, who('walikota', 'silas', 1.05, 40, { shirt: '#6b1f2e', trim: '#d9a846', pants: '#3a3f55' }), { start: 8, points: [[-9, 0, -8.9], [0, 0, -8.8], [9, 0, -8.9], [9.4, 0, -9.3], [9, 0, -9.6], [0, 0, -9.5], [-9, 0, -9.6], [-9.4, 0, -9.3]] });

/* ── Timur dan barat ── */
seesawKids(crowd, [kid('jungkit_-1', 0.72, 41, { shirt: '#f08aa0', trim: '#5b4b3e', hair: '#e0b355' }), kid('jungkit_1', 0.72, 43, { shirt: '#7bb24a', trim: '#5b4b3e', hair: '#4a3020', skin: '#d29a74' })], { x: 10.2, z: -1.5, yaw: 62 });
barrelRoller(crowd, who('tong', 'btr_cole', 1.02, 45, { shirt: '#c9853f', trim: '#2f5d6b' }), { x: 15.5, z: 3.9 });
stiltWalker(crowd, kid('egrang', 0.72, 46, { shirt: '#f0803c', trim: '#3f7fc4', hair: '#2e2523', skin: '#d29a74' }), { x: -11.2, z: 1.0 });
launderer(crowd, who('jemur', 'mara', 0.96, 47, { shirt: '#59a5a0', trim: '#e9d9b0', pants: '#59a5a0' }), { x: -9.6, z: -4.35, yaw: 200 });

/* ── Selatan, di sisi penonton ── */
jumpRope(crowd, [kid('tali_-1', 0.74, 49, { shirt: '#e2483d', trim: '#f7e3a0', hair: '#7a4024' }), kid('tali_1', 0.74, 51, { shirt: '#8c5fa8', trim: '#f7e3a0', hair: '#e0b355' })], kid('lompat', 0.76, 53, { shirt: '#3f9f8f', trim: '#f7e3a0', hair: '#2e2523', skin: '#c98d66' }), { x: -0.5, z: 11.2 });
hawker(crowd, who('labu', 'de_abe', 1.05, 54, { shirt: '#e0a63a', trim: '#5b4b3e' }), { x: 5.5, z: 12.2, yaw: 190 });
toasting(crowd, [{ ...who('gelas_0', 'de_walt', 1.02, 56, { shirt: '#f1ede4', trim: '#5b8f4a' }), x: -4.6, z: 9.3, yaw: 118 }, { ...who('gelas_1', 'cole', 1.02, 57, { shirt: '#59a5d8', trim: '#4a3328' }), x: -3.85, z: 9.3, yaw: -120 }]);
tosser(crowd, who('semangka', 'btr_don', 1.02, 58, { shirt: '#3f9f8f', trim: '#f2c14e' }), { x: -10.25, z: 4.4, yaw: 128 });
tag(crowd, [kid('kejar_0', 0.7, 60, { shirt: '#f5b83d', trim: '#3a5f8a', hair: '#e0b355' }), kid('kejar_1', 0.7, 61, { shirt: '#4f86c6', trim: '#f7e3a0', hair: '#4a3020', skin: '#d29a74' })], { x: -7.6, z: 8.6 });

/* ── Penjual permen yang ikut bicara di awal film ── */
stage.dialog.lend('penjual', candySeller(crowd, who('permen', 'hank', 1.04, 61, { shirt: '#d9803a', trim: '#5b8f4a' }), candy.way, candy.yaw));

/* ───────── Benda diam dan yang tertiup angin ───────── */
stage.add((set) => {
  const g = new Fairground(set, stage.origin);
  const stalls: Array<[number, number, number, number, Fruit[]]> = [[-3.35, -5.35, 6, 0xe2483d, ['orange', 'apple', 'lemon']], [-6.9, -5.3, 14, 0x3f9f8f, ['melon', 'tomato', 'pumpkin']], [8.7, -5.2, -16, 0xf0803c, ['pumpkin', 'apple', 'melon']], [5.5, 11.5, 188, 0x3f7fc4, ['pumpkin', 'orange', 'pumpkin']], [-9.6, 3.9, 128, 0xf5b83d, ['apple', 'lemon', 'melon']], [11.6, 2.5, -112, 0x7bb24a, ['tomato', 'orange', 'lemon']]];
  stalls.forEach(([x, z, yaw, a, goods], i) => g.stall(x, z, yaw, { a, goods, seed: i + 3 }));
  for (const [x, z, yaw] of [[3.7, -5.05, -14], [4.75, -5.6, 20], [-8.3, -4.1, 70], [9.5, 4.4, 10]]) g.put(strawBale(), x, z, yaw);
  for (const [x, z] of [[-5.45, -5.75], [6.9, -5.4], [7.35, -5.0], [-8.4, 3.2], [3.9, 11.9]]) g.put(waterBarrel(), x, z, x * 40);
  for (const [x, z, yaw, y, i] of [[-4.85, -5.95, 12, 0, 1], [-4.8, -5.95, 30, 0.45, 2], [6.75, -5.95, -10, 0, 3], [-10.6, 3.1, 40, 0, 4], [7.0, 11.4, 8, 0, 5], [12.4, 1.4, 60, 0, 6]]) g.put(crate(i).group, x, z, yaw, y);
  g.pumpkins([[4.55, 0.13, -4.3, 0.16], [4.85, 0.12, -4.45, 0.14], [4.68, 0.33, -4.4, 0.13], [-5.75, 0.14, -4.95, 0.17], [4.05, 0.14, 11.0, 0.17], [4.35, 0.12, 11.2, 0.14]]);
  g.poles([[-5.2, -6.9], [7.2, -6.9], [-5.6, 5.6], [7.6, 5.6]]);
  const lines: Array<[P3, P3, number]> = [[[-5.2, 4.65, -6.9], [7.2, 4.65, -6.9], 1.0], [[-5.2, 4.6, -6.9], [7.6, 4.6, 5.6], 0.55], [[7.2, 4.6, -6.9], [-5.6, 4.6, 5.6], 0.55], [[-5.2, 4.6, -6.9], [-13.4, 4.3, -8.2], 0.7], [[7.2, 4.6, -6.9], [15.4, 4.3, -8.2], 0.7], [[-5.6, 4.6, 5.6], [7.6, 4.6, 5.6], 0.3]];
  lines.forEach(([a, b, sag], i) => g.bunting(a, b, sag, i));
  g.laundry(3.6, -9.6, -5.0, 14);
  g.flock(7, 0, -24);
  return (t) => g.update(t);
});
