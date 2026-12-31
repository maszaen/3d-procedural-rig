/**
 * Lolos · arus sungainya untuk badan Jack dan talinya, dan yang ada di dasar sungai itu. Lebih besar dari sungai di map: di bawah jembatan
 * sudah hampir dua meter per detik, dan tidak rata. Datangnya tersentak-sentak, jadi tiap saat ia terdorong sedikit lagi ke hilir.
 */
import * as T from 'three';
import { Rapids } from 'rigmo/assets/rapids';
import { RiverWeeds, sunkenTree, type Weed } from 'rigmo/assets/riverbed';
import { Rocks, type Rock } from 'rigmo/assets/rocks';
import type { Water } from 'rigmo/sim/acting/freebody';
import { mulberry32 } from 'rigmo/sim/mathx';
import { riverLevel, riverSpeed } from 'rigmo/sim/riverDepths';
import { bed, level, LIP, ORIGIN, stage, v } from './panggung';

const [OX, OY, OZ] = ORIGIN;
/** Laju arusnya ke hilir di ruang set, meter per detik. */
export const current = (z: number) => Math.max(1.9, riverSpeed(z + OZ) + 0.35);
/** Sentakannya, 0..1 di frame film itu. Diisi badan.ts. */
export const gust = { at: (_t: number) => 0 };
/** Air yang dirasakan badan dan talinya: `t` = jam simulasinya, `kick` = sentakannya di jam itu. */
export const stream = (kick: (t: number) => number, open: (x: number, z: number) => number = () => 1): Water => ({
  level: (x, z) => level(x, z),
  flow: (p, t, out) => {
    const u = current(p.z) * open(p.x, p.z), deep = Math.max(0, level(p.x, Math.min(p.z, LIP)) - p.y), s = t / 24, east = Math.min(1, Math.max(0, (p.z - 19) / 7));
    return out.set(0.16 * u * Math.sin(s * 1.3 + p.z * 0.6) + 0.1 * Math.sin(s * 2.9 + p.y * 2) + 0.24 * u * east, 0.13 * u * Math.sin(s * 1.7 + p.x * 0.7 + p.y), u * Math.exp(-0.035 * deep) * (0.78 + 0.75 * kick(t)));
  },
});

/* ───────── Pohon yang tersangkut di dasar. Selanya nanti menjepit ujung talinya ───────── */
export const tree = sunkenTree({ root: [-10.6 + OX, bed(-10.6, -1.2) - 0.3 + OY, -1.2 + OZ], tip: [-2.1 + OX, level(0, 4) - 1.25 + OY, 3.95 + OZ], thick: 0.42, seed: 23 });
/** Sela cabangnya, ruang set, dan arah lewatnya ke hilir. */
export const FORK = tree.fork.clone().sub(v(OX, OY, OZ)), THROUGH = tree.through;
/** Dua cabangnya tidak ditembus tali. */
export const limbs = (p: T.Vector3, r: number) => tree.solid(p.clone().add(v(OX, OY, OZ)), r);
/** Koin itu di dasar sungai. */
export const COIN = { x: 0.9, z: 6.05 };

/* ───────── Batu besar dan ganggang di dasar dan di tepi baratnya ───────── */
/** Akar dan batu di tepi barat, tempat tangannya sampai, ruang set: puncak yang disentuhnya. */
export const BANK = { x: -3.75, z: 18.9 };
const rnd = mulberry32(41), rocks: Rock[] = [], weeds: Weed[] = [];
const lay = (x: number, z: number, s: number, up = 0.25, form?: Rock['form']) => { const q: Rock = { x: x + OX, y: bed(x, z) + s * up + OY, z: z + OZ, sx: s * (0.85 + 0.5 * rnd()), sy: s * (0.62 + 0.35 * rnd()), sz: s * (0.85 + 0.5 * rnd()), yaw: rnd() * 6.28, mat: 'wet', skin: 'mossy', form }; if (Math.hypot(x - COIN.x, z - COIN.z) > s * 1.35 + 0.45 && !(s > 0.3 && x > -6 && x < 0.5 && z > 19.2 && z < 24)) rocks.push(q); };
// Di tengahnya jarang dan besar, ke tepi makin rapat dan kecil. Di hilir batu pegangan itu tidak ada batu besar lagi: tidak ada pegangan kedua.
for (let i = 0; i < 26; i++) lay(-3 + 13 * rnd(), 1 + 21 * rnd(), 0.5 + 0.9 * rnd() ** 2);
for (let i = 0; i < 64; i++) { const z = 9 + 14 * rnd(), edge = -13 + 0.42 * (z - 9), x = edge + 7.5 * rnd(); if (level(x, z) - bed(x, z) > 0.5) lay(x, z, 0.22 + 0.62 * rnd() ** 1.6); }
// Kerikil di sekitar koin itu.
{ const r = mulberry32(77); for (let i = 0; i < 74; i++) { const a = r() * 6.28, far = 0.1 + 1.5 * r() ** 0.7, s = (0.022 + 0.085 * r() ** 2.2) * (0.7 + 0.5 * far), x = COIN.x + Math.cos(a) * far, z = COIN.z + Math.sin(a) * far; if (far > s + 0.075) rocks.push({ x: x + OX, y: bed(x, z) + s * 0.18 + OY, z: z + OZ, sx: s * (0.8 + 0.6 * r()), sy: s * (0.45 + 0.3 * r()), sz: s * (0.8 + 0.6 * r()), yaw: r() * 6.28, mat: 'wet', skin: r() < 0.6 ? 'mossy' : 'dry', form: r() < 0.5 ? 'cobble1' : 'cobble2' }); } }
export const HOLD_ROCK = { x: BANK.x, y: bed(BANK.x, BANK.z) + 0.5, z: BANK.z, s: [0.95, 0.86, 0.8] as const };
rocks.push({ x: HOLD_ROCK.x + OX, y: HOLD_ROCK.y + OY, z: HOLD_ROCK.z + OZ, sx: HOLD_ROCK.s[0], sy: HOLD_ROCK.s[1], sz: HOLD_ROCK.s[2], yaw: 0.7, mat: 'wet', skin: 'mossy', form: 'boulder1' });
for (let i = 0; i < 90; i++) { const z = 3 + 19 * rnd(), x = -12 + 0.4 * (z - 9) + 9.5 * rnd() ** 0.8; if (level(x, z) - bed(x, z) > 0.55) weeds.push({ x: x + OX, y: bed(x, z) + OY, z: z + OZ, long: 0.5 + 1.1 * rnd(), wide: 0.03 + 0.02 * rnd() }); }

stage.add((set) => {
  const stones = new Rocks(rocks, { wet: 0x6a6c5c }), grass = new RiverWeeds([...tree.weeds, ...weeds], { speed: (z) => current(z - OZ) });
  // Mukanya: guratan buih yang hanyut dengan laju arus ini, dari bawah jembatan sampai airnya memutih sendiri.
  const top = new Rapids({ level: riverLevel, speed: (z) => current(z - OZ), x: [-10 + OX, 17 + OX], from: -5 + OZ, lip: 19.4 + OZ, streak: 0.17, white: 0.8, seed: 29 });
  set.add(tree.group, stones, grass.mesh, top.group);
  return (t) => { grass.update(t); top.update(t); };
});

/** Titik kamera di dunia yang isinya hanyut lewat: sedikit di depan lensanya. */
export const ahead = (far: number) => (t: number) => { const c = stage.show.camera(t), eye = new T.Vector3(...c.eye), at = new T.Vector3(...c.at); return eye.addScaledVector(at.sub(eye).normalize(), far).add(v(OX, OY, OZ)); };
