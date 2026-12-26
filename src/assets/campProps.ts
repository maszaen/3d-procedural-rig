/** Benda malam di perkemahan dan pos jaga: api unggun, batang kayu untuk duduk, dadu, dan jendela yang menyala. Titik nolnya di lantai. */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { glow } from '../sim/woodwork';
import { Toy, toon, type P3 } from './toy';

const PI = Math.PI;
export interface Campfire {
  group: T.Group;
  /** Letak apinya, untuk lampu film. */
  flame: P3;
  /** `power` 0..1, `t` = frame akting. */
  burn(power: number, t: number): void;
}
/** Api unggun: lingkaran batu, kayu yang disusun mengerucut, bara, lidah api yang menjilat, dan percik yang naik. */
export function campfire(seed = 4): Campfire {
  const rnd = mulberry32(seed * 131 + 7), t = new Toy(0.004), group = new T.Group(), stone = [0x8a7f78, 0x766c68, 0x9a8c80].map((c) => toon(c)), bark = toon(0x4a3226), char = toon(0x241a1a), cut = toon(0xa9794c);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2 + rnd() * 0.18, r = 0.44 + rnd() * 0.04, g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = 1 + 0.13 * Math.sin(p.getX(k) * 3.1 + i * 5) * Math.cos(p.getZ(k) * 2.7 + i * 3); p.setXYZ(k, p.getX(k) * s, p.getY(k) * s, p.getZ(k) * s); }
    g.computeVertexNormals();
    t.add(stone[i % 3], g, [Math.cos(a) * r, 0.045, Math.sin(a) * r], [rnd(), a, rnd()], [0.095 + rnd() * 0.03, 0.07 + rnd() * 0.025, 0.08 + rnd() * 0.02]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.4 + rnd() * 0.3, x = Math.cos(a), z = Math.sin(a), low: P3 = [x * 0.33, 0.045, z * 0.33], mid: P3 = [x * 0.15, 0.19, z * 0.15], top: P3 = [-x * 0.035, 0.36 + rnd() * 0.05, -z * 0.035];
    t.rod(bark, low, mid, 0.04, 0.037, 9).rod(char, mid, top, 0.037, 0.028, 9).ball(cut, low, [0.038, 0.036, 0.038], undefined, 10);
  }
  t.lathe(char, [[0, 0.012], [0.34, 0.01], [0.38, 0]], undefined, undefined, 26);
  group.add(t.done());
  const flat = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false }), coal = flat(0xff5a1c), embers = new T.Group();
  for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.DodecahedronGeometry(0.03 + rnd() * 0.018), coal), a = rnd() * 6.28, r = rnd() * 0.17; m.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r); embers.add(m); }
  const shape = (r: number, h: number) => { const g = new T.LatheGeometry([[0, 0], [r * 0.7, h * 0.05], [r, h * 0.2], [r * 0.9, h * 0.36], [r * 0.56, h * 0.6], [r * 0.24, h * 0.82], [0, h]].map(([x, y]) => new T.Vector2(x, y)), 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / h; p.setX(i, p.getX(i) + 0.32 * r * Math.sin(u * 3.2) * u); } return g; };
  /** Lidah api: jingga di luar, kuning di dalam, masing-masing dengan iramanya sendiri. */
  const tongues = ([[0, 0, 0.15, 0.56, 0xff7a1e], [0.085, 0.05, 0.095, 0.4, 0xff6414], [-0.08, 0.055, 0.1, 0.43, 0xff6c18], [0.015, -0.085, 0.09, 0.37, 0xff5a12], [0, 0.03, 0.095, 0.38, 0xffb233], [0.05, 0.07, 0.055, 0.25, 0xffc148], [-0.045, 0.075, 0.058, 0.27, 0xffbd40], [0, 0.07, 0.05, 0.21, 0xfff0a8]] as const).map(([x, z, r, h, color], i) => {
    // Yang kuning selalu terlihat di dalam yang jingga: digambar sesudahnya, dan tidak saling menutupi.
    const paint = flat(color); paint.transparent = true; paint.depthWrite = false;
    const m = new T.Mesh(shape(r, h), paint); m.renderOrder = 2 + Math.floor(i / 4) + Math.floor(i / 7); m.position.set(x, 0.05, z); m.rotation.y = i * 1.7; group.add(m); return m;
  });
  const sparks = Array.from({ length: 9 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(0.007, 6, 5), flat(i % 2 ? 0xffc65a : 0xff8a34)); group.add(m); return { m, at: rnd() * 60, life: 34 + rnd() * 26, a: rnd() * 6.28, far: 0.06 + rnd() * 0.16 }; });
  const halo = glow(group, [0, 0.34, 0], 1.7);
  group.add(embers);
  group.name = 'Campfire';
  return {
    group, flame: [0, 0.42, 0],
    burn(power, k) {
      const on = power > 0.01;
      tongues.forEach((m, i) => {
        m.visible = on;
        const w = 0.31 + 0.07 * i, lick = 0.82 + 0.2 * Math.sin(k * w + i * 2.1) + 0.12 * Math.sin(k * w * 2.3 + i);
        m.scale.set(power * (0.92 + 0.08 * Math.sin(k * 0.5 + i)), Math.max(0.05, power * lick), power * (0.92 + 0.08 * Math.cos(k * 0.43 + i)));
        m.rotation.z = 0.09 * Math.sin(k * w * 0.8 + i); m.rotation.x = 0.08 * Math.cos(k * w * 0.7 + i * 1.3);
      });
      for (const { m, at, life, a, far } of sparks) {
        const u = (((k + at) % life) + life) % life / life;
        m.visible = on && u < 0.96;
        m.position.set(Math.cos(a + u * 2.6) * far * (0.3 + u), 0.3 + u * 1.25, Math.sin(a + u * 2.6) * far * (0.3 + u));
        m.scale.setScalar(1 - u * 0.8);
      }
      coal.color.setHex(0xff5a1c).multiplyScalar(0.7 + 0.3 * power + 0.1 * Math.sin(k * 0.4));
      halo.visible = on;
      (halo.material as T.SpriteMaterial).opacity = 0.5 * power * (0.92 + 0.08 * Math.sin(k * 0.6));
    },
  };
}
/** Batang kayu rebah untuk duduk di dekat api, dudukannya di 0,4 m. Memanjang di x. */
export function logSeat(long = 1, seed = 2) {
  const t = new Toy(0.004), rnd = mulberry32(seed * 71), bark = toon(0x6b4a34), dark = toon(0x523726), wood = toon(0xc99b66), ring = toon(0xa87845), R = 0.2;
  t.rod(bark, [-long / 2, R, 0], [long / 2, R, 0], R, R * 0.96, 18);
  for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, x = (rnd() - 0.5) * long * 0.7; t.rod(dark, [x - 0.12, R + Math.sin(a) * R * 0.99, Math.cos(a) * R * 0.99], [x + 0.12, R + Math.sin(a + 0.1) * R * 0.99, Math.cos(a + 0.1) * R * 0.99], 0.007, 0.004, 6); }
  for (const s of [-1, 1]) { t.rod(wood, [(s * long) / 2, R, 0], [s * (long / 2 + 0.008), R, 0], R * 0.86, R * 0.86, 20); for (const r of [0.62, 0.36, 0.14]) t.ring(ring, [s * (long / 2 + 0.009), R, 0], R * r, 0.004, [0, PI / 2, 0]); }
  return t.done();
}
/** Satu dadu tulang, sisi 2,6 cm supaya terbaca dari jauh. Titik nolnya di tengah. */
export function die() {
  const t = new Toy(0.0014), pips = new Toy(), bone = toon(0xf2e6cc), ink = toon(0x3a2020), S = 0.026, h = S / 2;
  t.box(bone, [0, 0, 0], [S, S, S], 0.0045);
  const q = S * 0.26, dot = (at: P3) => pips.ball(ink, at, at.map((k) => (Math.abs(k) >= h ? 0.0007 : 0.0031)) as P3, undefined, 12), faces: Array<[number, (a: number, b: number) => P3]> = [[1, (a, b) => [a, h, b]], [6, (a, b) => [a, -h, b]], [2, (a, b) => [a, b, h]], [5, (a, b) => [a, b, -h]], [3, (a, b) => [h, a, b]], [4, (a, b) => [-h, a, b]]];
  for (const [n, at] of faces) { if (n % 2) dot(at(0, 0)); if (n > 1) { dot(at(-q, -q)); dot(at(q, q)); } if (n > 3) { dot(at(-q, q)); dot(at(q, -q)); } if (n === 6) { dot(at(-q, 0)); dot(at(q, 0)); } }
  return t.done().add(pips.done(false));
}

export interface LitWindow {
  group: T.Group;
  /** Bayangan orang di dalam: letaknya dari tengah jendela (meter), null = tidak ada orang. */
  shade(x: number | null): void;
}
/** Jendela barak yang menyala di malam hari, rata dengan dindingnya. Muka jendelanya di +z, titik nolnya di tengahnya. */
export function litWindow(w = 0.92, h = 0.78): LitWindow {
  const t = new Toy(0.004), frame = toon(0x5a3b27), sill = toon(0x6d4a31), shut = toon(0x4c5f5a), group = new T.Group();
  for (const s of [-1, 1]) t.box(frame, [s * (w / 2 + 0.035), 0, 0.03], [0.07, h + 0.14, 0.07], 0.006).box(frame, [0, s * (h / 2 + 0.035), 0.03], [w + 0.14, 0.07, 0.07], 0.006);
  t.box(frame, [0, 0, 0.026], [0.032, h, 0.034]).box(frame, [0, 0, 0.026], [w, 0.032, 0.034]).box(sill, [0, -h / 2 - 0.085, 0.07], [w + 0.24, 0.035, 0.16], 0.006);
  for (const s of [-1, 1]) { const x = s * (w * 0.75 + 0.1); t.box(shut, [x, 0, 0.034], [w / 2 + 0.02, h + 0.06, 0.03], 0.005); for (let i = 0; i < 7; i++) t.box(frame, [x, -h / 2 + 0.07 + (i * (h - 0.14)) / 6, 0.052], [w / 2 - 0.07, 0.03, 0.012], 0.003); }
  group.add(t.done());
  // Kacanya: terang di bawah dekat lampunya, meredup ke atas.
  const paper = document.createElement('canvas'), g = paper.getContext('2d')!; paper.width = paper.height = 64;
  const fade = g.createRadialGradient(24, 46, 4, 30, 38, 52); fade.addColorStop(0, '#ffe9ae'); fade.addColorStop(0.5, '#ffbf62'); fade.addColorStop(1, '#c9762e'); g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(paper); map.colorSpace = T.SRGBColorSpace;
  const glass = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false })); glass.position.z = 0.006;
  const man = new T.Shape(); man.absarc(0, 0.13, 0.115, -0.9, Math.PI + 0.9); man.lineTo(-0.2, -0.05); man.quadraticCurveTo(-0.24, -0.1, -0.24, -h); man.lineTo(0.24, -h); man.quadraticCurveTo(0.24, -0.1, 0.2, -0.05); man.closePath();
  const body = new T.Mesh(new T.ShapeGeometry(man, 20), new T.MeshBasicMaterial({ color: 0x5a2d16, transparent: true, opacity: 0.86 })); body.position.z = 0.0075;
  group.add(glass, body);
  group.name = 'Lit window';
  const geo = body.geometry.attributes.position, rest = (geo as T.BufferAttribute).clone();
  return {
    group,
    shade(x) {
      body.visible = x !== null && Math.abs(x) < w / 2 + 0.24;
      if (!body.visible) return;
      // Hanya yang di belakang kacanya yang terlihat.
      for (let i = 0; i < geo.count; i++) geo.setXY(i, T.MathUtils.clamp(rest.getX(i) + x!, -w / 2, w / 2), Math.max(rest.getY(i), -h / 2));
      geo.needsUpdate = true;
    },
  };
}
