/**
 * np01/lab/labMats.ts — Material PBR laboratorium (dibagi semua objek lab).
 * Tekstur prosedural: ubin epoxy lab + nat, stainless brushed (anisotropik lewat normal garis), resin epoxy worktop,
 * powder-coat putih, karet, plastik ABS, kaca borosilikat, label & layar (kanvas).
 */
import * as THREE from 'three';
import { pixelMaps, heightToNormal, tex, noise2, fbm2, canvas, plasterPBR, woodPBR } from '../room/tex';

export interface LabMats {
  tile: THREE.MeshPhysicalMaterial;
  grout: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  epoxyTop: THREE.MeshPhysicalMaterial;
  powderWhite: THREE.MeshStandardMaterial;
  powderGrey: THREE.MeshStandardMaterial;
  plasticWhite: THREE.MeshPhysicalMaterial;
  plasticDark: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  glassThin: THREE.MeshPhysicalMaterial;
  tankGlass: THREE.MeshPhysicalMaterial;
  liquidClear: THREE.MeshPhysicalMaterial;
  liquidAmber: THREE.MeshPhysicalMaterial;
  liquidBlue: THREE.MeshPhysicalMaterial;
  liquidGreen: THREE.MeshPhysicalMaterial;
  liquidRed: THREE.MeshPhysicalMaterial;
  preserveFluid: THREE.MeshPhysicalMaterial;
  ledCyan: THREE.MeshStandardMaterial;
  ledWhite: THREE.MeshStandardMaterial;
  ledGreen: THREE.MeshStandardMaterial;
  ledRed: THREE.MeshStandardMaterial;
  ledAmber: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  walnut: THREE.MeshPhysicalMaterial;
  bone: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  cork: THREE.MeshStandardMaterial;
  all: THREE.Material[];
}

export function makeLabMats(): LabMats {
  // ubin epoxy abu terang (60 cm) — 1 tekstur = 1 ubin, nat sebagai geometri terpisah
  const tileT = (() => {
    const m = pixelMaps(512, 512, (x, y) => {
      const n = fbm2(x / 70, y / 70, 4, 91) * 0.5 + 0.5;
      const fleck = noise2(x * 0.9, y * 0.9, 92) > 0.72 ? 1 : 0;
      const scuff = Math.max(0, fbm2(x / 30 + 3, y / 200, 3, 93)) * 0.3;
      const base = 214 + n * 10 - fleck * 18 - scuff * 20;
      return { rgb: [base, base + 1, base + 3], h: 0.5 + n * 0.08 - fleck * 0.1, r: 0.22 + n * 0.08 + scuff * 0.3 };
    });
    return { map: tex(m.albedo), normalMap: tex(heightToNormal(m.height, m.w, m.h, 1.2), false), roughnessMap: tex(m.rough, false) };
  })();
  const tile = new THREE.MeshPhysicalMaterial({ map: tileT.map, normalMap: tileT.normalMap, roughnessMap: tileT.roughnessMap, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.15, normalScale: new THREE.Vector2(0.4, 0.4) });
  const grout = new THREE.MeshStandardMaterial({ color: '#8f9296', roughness: 0.95 });
  const pl = plasterPBR();
  const plaster = new THREE.MeshStandardMaterial({ map: pl.map, normalMap: pl.normalMap, roughnessMap: pl.roughnessMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.9 });
  const trim = new THREE.MeshStandardMaterial({ color: '#f2ece0', roughness: 0.36 });
  // stainless brushed: garis halus satu arah sebagai normal map
  const brushed = (() => {
    const m = pixelMaps(512, 512, (x, y) => {
      const line = noise2(x * 0.02, y * 3.2, 95) * 0.6 + noise2(x * 0.05, y * 9, 96) * 0.4;
      const v = 0.5 + line * 0.5;
      return { rgb: [200 + line * 20, 203 + line * 20, 207 + line * 20], h: v, r: 0.32 + line * 0.08 };
    });
    return { map: tex(m.albedo), normalMap: tex(heightToNormal(m.height, m.w, m.h, 0.8), false), roughnessMap: tex(m.rough, false) };
  })();
  const steel = new THREE.MeshStandardMaterial({ color: '#d6d9dd', metalness: 1, roughness: 0.34, map: brushed.map, normalMap: brushed.normalMap, roughnessMap: brushed.roughnessMap, normalScale: new THREE.Vector2(0.25, 0.25) });
  const steelDark = new THREE.MeshStandardMaterial({ color: '#7a7f86', metalness: 1, roughness: 0.42, normalMap: brushed.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8ebee', metalness: 1, roughness: 0.08 });
  const epoxyT = (() => {
    const m = pixelMaps(256, 256, (x, y) => {
      const n = fbm2(x / 40, y / 40, 3, 97) * 0.5 + 0.5;
      const b = 28 + n * 8;
      return { rgb: [b, b, b + 2], h: 0.5 + n * 0.05, r: 0.35 + n * 0.1 };
    });
    return { map: tex(m.albedo), normalMap: tex(heightToNormal(m.height, m.w, m.h, 0.8), false) };
  })();
  const epoxyTop = new THREE.MeshPhysicalMaterial({ map: epoxyT.map, normalMap: epoxyT.normalMap, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const powderWhite = new THREE.MeshStandardMaterial({ color: '#eef0f1', roughness: 0.45, metalness: 0.1, normalMap: epoxyT.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) });
  const powderGrey = new THREE.MeshStandardMaterial({ color: '#a9aeb4', roughness: 0.5, metalness: 0.15, normalMap: epoxyT.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) });
  const plasticWhite = new THREE.MeshPhysicalMaterial({ color: '#f4f5f3', roughness: 0.32, clearcoat: 0.3 });
  const plasticDark = new THREE.MeshPhysicalMaterial({ color: '#2a2d31', roughness: 0.4, clearcoat: 0.2 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.92 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transmission: 1, thickness: 0.003, ior: 1.47, transparent: true, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const glassThin = new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.04, transmission: 1, thickness: 0.0015, ior: 1.47, transparent: true, side: THREE.DoubleSide });
  const tankGlass = new THREE.MeshPhysicalMaterial({ color: '#f2fbff', roughness: 0.015, transmission: 1, thickness: 0.035, ior: 1.5, transparent: true, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const liq = (c: string, att: number) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, transmission: 0.92, thickness: 0.04, ior: 1.34, transparent: true, attenuationColor: new THREE.Color(c), attenuationDistance: att });
  const liquidClear = liq('#eef8ff', 2);
  const liquidAmber = liq('#d68a2a', 0.08);
  const liquidBlue = liq('#3f7fd6', 0.1);
  const liquidGreen = liq('#5fb55a', 0.12);
  const liquidRed = liq('#b8323a', 0.08);
  const preserveFluid = new THREE.MeshPhysicalMaterial({ color: '#e6fbff', roughness: 0.0, transmission: 1, thickness: 1.0, ior: 1.34, transparent: true, attenuationColor: new THREE.Color('#bfeaf2'), attenuationDistance: 3.5, side: THREE.DoubleSide, depthWrite: false });
  const led = (c: string, i: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });
  const ledCyan = led('#a8f0ff', 3);
  const ledWhite = led('#fff6e8', 4);
  const ledGreen = led('#4dff7a', 2.5);
  const ledRed = led('#ff3b30', 2.5);
  const ledAmber = led('#ffb020', 2.5);
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#2c3036', metalness: 0.85, roughness: 0.42, normalMap: brushed.normalMap, normalScale: new THREE.Vector2(0.2, 0.2) });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a45a', metalness: 1, roughness: 0.28 });
  const w = woodPBR('walnut');
  const walnut = new THREE.MeshPhysicalMaterial({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, roughness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const bone = new THREE.MeshStandardMaterial({ color: '#e7dcc4', roughness: 0.6 });
  const paper = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.92 });
  const cork = new THREE.MeshStandardMaterial({ color: '#a8835a', roughness: 0.95 });
  const all = [tile, grout, plaster, trim, steel, steelDark, chrome, epoxyTop, powderWhite, powderGrey, plasticWhite, plasticDark, rubber, glass, glassThin, tankGlass, liquidClear, liquidAmber, liquidBlue, liquidGreen, liquidRed, preserveFluid, ledCyan, ledWhite, ledGreen, ledRed, ledAmber, darkMetal, brass, walnut, bone, paper, cork];
  return { tile, grout, plaster, trim, steel, steelDark, chrome, epoxyTop, powderWhite, powderGrey, plasticWhite, plasticDark, rubber, glass, glassThin, tankGlass, liquidClear, liquidAmber, liquidBlue, liquidGreen, liquidRed, preserveFluid, ledCyan, ledWhite, ledGreen, ledRed, ledAmber, darkMetal, brass, walnut, bone, paper, cork, all };
}

/** Tekstur kanvas sederhana dengan teks/garis (label, tanda, layar). Dibuat sekali per kunci. */
const canvasCache = new Map<string, THREE.Texture>();
export function drawTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const hit = canvasCache.get(key);
  if (hit) return hit;
  const { c, g } = canvas(w, h);
  draw(g, w, h);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  canvasCache.set(key, t);
  return t;
}
export function disposeLabTextures() {
  for (const t of canvasCache.values()) t.dispose();
  canvasCache.clear();
}
