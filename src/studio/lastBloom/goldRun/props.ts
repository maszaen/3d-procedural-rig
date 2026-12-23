/** Peti emas, tas kulit, dan batang emas untuk Scene 01. Semua dalam meter. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeWoodPlankTexture } from '../../../sim/townTextures';

const mat = (color: number, roughness = 0.7, metalness = 0, extra: T.MeshStandardMaterialParameters = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
function put(parent: T.Object3D, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
const box = (w: number, h: number, d: number, r = 0) =>
  r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d);

function stencil(text: string, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(24,17,11,.88)';
  g.font = `bold ${c.height * 0.72}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, c.height * 0.54, 980);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }));
}

export const BAR = { l: 0.2, h: 0.046, w: 0.07 };
export function goldBar() {
  const shape = new T.Shape();
  const a = BAR.w / 2, b = a * 0.74, h = BAR.h;
  shape.moveTo(-a, 0).lineTo(a, 0).lineTo(b, h).lineTo(-b, h).closePath();
  const geo = new T.ExtrudeGeometry(shape, { depth: BAR.l - 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 2 });
  geo.translate(0, 0, -BAR.l / 2 + 0.006);
  geo.computeVertexNormals();
  const g = new T.Group();
  put(g, geo, mat(0xffb62e, 0.26, 0.35, { emissive: 0x6a3a00, emissiveIntensity: 0.55 }));
  const stamp = mat(0xb87710, 0.5, 0.3);
  put(g, box(0.034, 0.002, 0.09), stamp, 0, BAR.h + 0.001, 0);
  return g;
}

/** Peti emas: panjang di sumbu z, depannya menghadap −x (sisi Caleb). Titik asal di lantai tengah peti. */
export const CHEST = { w: 0.6, d: 0.94, h: 0.56 };
export function goldChest() {
  const { w, d, h } = CHEST, g = new T.Group();
  g.name = 'Gold chest';
  const wood = mat(0x8a5731, 0.78, 0, { map: makeWoodPlankTexture(0xffffff, 517, 5, true) });
  const iron = mat(0x2c3236, 0.52, 0.35), dark = mat(0x2a1710, 0.95), rivet = mat(0x8d8f8c, 0.4, 0.4);
  const t = 0.045;
  put(g, box(w, 0.05, d), wood, 0, 0.045, 0);
  for (const s of [-1, 1]) {
    put(g, box(t, h - 0.02, d, 0.006), wood, s * (w / 2 - t / 2), h / 2 + 0.02, 0);
    put(g, box(w - 0.02, h - 0.02, t, 0.006), wood, 0, h / 2 + 0.02, s * (d / 2 - t / 2));
    put(g, box(0.06, 0.03, d + 0.02), dark, s * (w / 2 - 0.05), 0.015, 0);
  }
  for (const z of [-0.33, 0.33]) {
    for (const s of [-1, 1]) put(g, box(0.012, h, 0.06), iron, s * (w / 2 + 0.004), h / 2 + 0.02, z);
    for (const y of [0.09, 0.28, 0.47]) for (const s of [-1, 1])
      put(g, new T.SphereGeometry(0.011, 10, 8), rivet, s * (w / 2 + 0.011), y, z);
  }
  for (const s of [-1, 1]) {
    for (const y of [0.05, h - 0.01]) put(g, box(w + 0.024, 0.05, 0.012), iron, 0, y, s * (d / 2 + 0.004));
    for (const sx of [-1, 1]) put(g, box(0.05, h, 0.05, 0.008), iron, sx * (w / 2 - 0.014), h / 2 + 0.02, s * (d / 2 - 0.014));
    const ring = put(g, new T.TorusGeometry(0.055, 0.009, 8, 24, Math.PI), iron, 0, 0.33, s * (d / 2 + 0.016));
    ring.rotation.set(0, 0, Math.PI);
  }
  const mark = stencil('U.S. MINT  ·  GOLD', 0.74, 0.1);
  mark.position.set(-w / 2 - 0.0125, 0.17, 0);
  mark.rotation.y = -Math.PI / 2;
  g.add(mark);
  // Isi: tiga lapis batang emas di atas kain gelap.
  put(g, box(w - 0.1, 0.02, d - 0.1), dark, 0, 0.3, 0);
  const bars: T.Group[] = [];
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) {
    const b = goldBar();
    b.rotation.y = Math.PI / 2;
    b.position.set(-0.115 + i * 0.225, 0.31 + layer * (BAR.h + 0.004), -0.335 + j * 0.0838);
    g.add(b);
    bars.push(b);
  }
  // Tutup berengsel di sisi jauh.
  const lid = new T.Group();
  lid.position.set(w / 2, h + 0.02, 0);
  g.add(lid);
  put(lid, box(w + 0.02, 0.05, d + 0.02, 0.01), wood, -w / 2, 0.026, 0);
  put(lid, box(w - 0.06, 0.012, d - 0.06), dark, -w / 2, -0.004, 0);
  for (const z of [-0.33, 0.33]) {
    put(lid, box(w + 0.04, 0.012, 0.06), iron, -w / 2, 0.055, z);
    put(lid, box(0.012, 0.09, 0.06), iron, -w - 0.014, 0.01, z);
    for (const x of [-0.08, -0.3, -0.52]) put(lid, new T.SphereGeometry(0.011, 10, 8), rivet, x, 0.063, z);
  }
  put(lid, box(0.014, 0.13, 0.07), iron, -w - 0.02, -0.02, 0);
  // Gembok kuningan.
  const lock = new T.Group();
  g.add(lock);
  const brass = mat(0xb98a35, 0.36, 0.35);
  put(lock, box(0.034, 0.078, 0.068, 0.01), brass, 0, 0, 0);
  const shackle = put(lock, new T.TorusGeometry(0.024, 0.0065, 8, 24, Math.PI), rivet, 0, 0.04, 0);
  shackle.rotation.y = Math.PI / 2;
  put(lock, new T.CylinderGeometry(0.007, 0.007, 0.004, 12).rotateZ(Math.PI / 2), dark, -0.018, -0.005, 0);
  return { group: g, lid, lock, bars };
}

/** Tas kulit selempang di pinggul kiri. Bidang z = depan badan. */
export function satchel() {
  const g = new T.Group(), hide = mat(0x6d3c1d, 0.62), edge = mat(0x3c2010, 0.7), brass = mat(0xc09a48, 0.35, 0.4);
  const body = put(g, box(0.085, 0.19, 0.235, 0.03), hide, 0, -0.095, 0);
  const flap = new T.Group();
  g.add(flap);
  flap.position.set(-0.03, 0.002, 0);
  put(flap, box(0.1, 0.014, 0.245, 0.005), edge, 0.032, 0, 0);
  put(flap, box(0.014, 0.12, 0.24, 0.005), edge, 0.078, -0.06, 0);
  put(flap, box(0.006, 0.03, 0.03, 0.004), brass, 0.087, -0.1, 0);
  return { group: g, body, flap };
}
export const strapMaterial = () => mat(0x4a2713, 0.7);
