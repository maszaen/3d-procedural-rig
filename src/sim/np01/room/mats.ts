/**
 * np01/room/mats.ts — Material PBR bersama ruang klasik (dibuat sekali, dibagi semua objek).
 */
import * as THREE from 'three';
import { woodPBR, plasterPBR, fabricPBR } from './tex';

export interface RoomMats {
  plaster: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  oakFloor: THREE.MeshStandardMaterial;
  walnut: THREE.MeshPhysicalMaterial;
  mahogany: THREE.MeshPhysicalMaterial;
  ebonyLacquer: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  brassDark: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  mirror: THREE.MeshStandardMaterial;
  ivoryKey: THREE.MeshPhysicalMaterial;
  blackKey: THREE.MeshPhysicalMaterial;
  felt: THREE.MeshStandardMaterial;
  drape: THREE.MeshPhysicalMaterial;
  sheer: THREE.MeshPhysicalMaterial;
  upholstery: THREE.MeshPhysicalMaterial;
  velvetRed: THREE.MeshPhysicalMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  steel: THREE.MeshStandardMaterial;
  stringMat: THREE.MeshStandardMaterial;
  shadeFabric: THREE.MeshPhysicalMaterial;
  section: THREE.MeshStandardMaterial;
  leaf: THREE.MeshPhysicalMaterial;
  soil: THREE.MeshStandardMaterial;
  crystal: THREE.MeshPhysicalMaterial;
  bulb: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  all: THREE.Material[];
}

function woodMat(species: 'oak' | 'walnut' | 'mahogany' | 'ebony', physical: boolean, clearcoat = 0.6) {
  const t = woodPBR(species);
  const common = { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(0.6, 0.6) };
  return physical
    ? new THREE.MeshPhysicalMaterial({ ...common, roughness: 0.55, clearcoat, clearcoatRoughness: 0.18 })
    : new THREE.MeshStandardMaterial({ ...common, roughness: 0.62 });
}

export function makeRoomMats(): RoomMats {
  const pl = plasterPBR();
  const plaster = new THREE.MeshStandardMaterial({ map: pl.map, normalMap: pl.normalMap, roughnessMap: pl.roughnessMap, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.9 });
  const trim = new THREE.MeshStandardMaterial({ color: '#f3ecdf', roughness: 0.38, normalMap: pl.normalMap, normalScale: new THREE.Vector2(0.12, 0.12) });
  const oakFloor = woodMat('oak', false) as THREE.MeshStandardMaterial;
  oakFloor.vertexColors = true;
  const walnut = woodMat('walnut', true, 0.75) as THREE.MeshPhysicalMaterial;
  const mahogany = woodMat('mahogany', true, 0.55) as THREE.MeshPhysicalMaterial;
  const ebony = woodPBR('ebony');
  const ebonyLacquer = new THREE.MeshPhysicalMaterial({ color: '#0d0b0a', map: ebony.map, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04, normalMap: ebony.normalMap, normalScale: new THREE.Vector2(0.08, 0.08) });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a45a', metalness: 1, roughness: 0.26 });
  const brassDark = new THREE.MeshStandardMaterial({ color: '#8c6b32', metalness: 1, roughness: 0.38 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d4ad5c', metalness: 1, roughness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.006, ior: 1.52, transparent: true, opacity: 1, envMapIntensity: 1.2 });
  const mirror = new THREE.MeshStandardMaterial({ color: '#d9dde0', metalness: 1, roughness: 0.03 });
  const ivoryKey = new THREE.MeshPhysicalMaterial({ color: '#f4efe2', roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.12, sheen: 0.2 });
  const blackKey = new THREE.MeshPhysicalMaterial({ color: '#0e0d0d', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.1 });
  const feltT = fabricPBR('felt', '#7a1d22', false, 18);
  const felt = new THREE.MeshStandardMaterial({ map: feltT.map, normalMap: feltT.normalMap, roughness: 1 });
  const dr = fabricPBR('drape', '#d8c7a4', true, 5);
  const drape = new THREE.MeshPhysicalMaterial({ map: dr.map, normalMap: dr.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.85, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new THREE.Color('#fff2d6'), side: THREE.DoubleSide });
  const sh = fabricPBR('sheer', '#ffffff', false, 10);
  const sheer = new THREE.MeshPhysicalMaterial({ color: '#fbf8f2', map: sh.map, normalMap: sh.normalMap, roughness: 0.7, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, sheen: 0.6, sheenColor: new THREE.Color('#ffffff') });
  const up = fabricPBR('uph', '#e2d4b6', false, 9);
  const upholstery = new THREE.MeshPhysicalMaterial({ map: up.map, normalMap: up.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.9, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff4dc') });
  const vr = fabricPBR('velvet', '#6b1a24', false, 14);
  const velvetRed = new THREE.MeshPhysicalMaterial({ map: vr.map, normalMap: vr.normalMap, roughness: 0.8, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#d87a84') });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#2f5a6e', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c8ccd0', metalness: 1, roughness: 0.2 });
  const stringMat = new THREE.MeshStandardMaterial({ color: '#d9c38a', metalness: 1, roughness: 0.25 });
  const shadeFabric = new THREE.MeshPhysicalMaterial({ map: up.map, color: '#f6e9cf', roughness: 0.85, side: THREE.DoubleSide, transmission: 0.25, thickness: 0.002, emissive: '#ffd59a', emissiveIntensity: 0 });
  const section = new THREE.MeshStandardMaterial({ color: '#2a2623', roughness: 0.9 });
  const leaf = new THREE.MeshPhysicalMaterial({ color: '#3d6b2e', roughness: 0.55, sheen: 0.3, side: THREE.DoubleSide, clearcoat: 0.3 });
  const soil = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 1 });
  const crystal = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.0, transmission: 1, thickness: 0.012, ior: 1.7, dispersion: 4, transparent: true, envMapIntensity: 2 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff4dd', emissive: '#ffcf8a', emissiveIntensity: 3.2, roughness: 0.3 });
  const paper = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.95 });
  const all = [plaster, trim, oakFloor, walnut, mahogany, ebonyLacquer, brass, brassDark, gold, glass, mirror, ivoryKey, blackKey, felt, drape, sheer, upholstery, velvetRed, ceramic, steel, stringMat, shadeFabric, section, leaf, soil, crystal, bulb, paper];
  return { plaster, trim, oakFloor, walnut, mahogany, ebonyLacquer, brass, brassDark, gold, glass, mirror, ivoryKey, blackKey, felt, drape, sheer, upholstery, velvetRed, ceramic, steel, stringMat, shadeFabric, section, leaf, soil, crystal, bulb, paper, all };
}
