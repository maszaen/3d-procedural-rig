/**
 * np01/lab/labSite.ts — Acuan posisi deterministik Scene 2 (dipakai DUNIA dan KAMERA):
 * lab → mikroskop utama → slide (irisan Golgi, 1 unit = 10 µm) → situs sinaps hero → nano (1 unit = 10 nm).
 */
import * as THREE from 'three';

export const LAB_ORIGIN = new THREE.Vector3(0, 0, -40);
const LAB_X0 = -4.5;
/** permukaan atas slide kaca di lokal mikroskop (tengah irisan) */
export const SLIDE_LOCAL = new THREE.Vector3(0, 0.1773, 0.055);
export const SLIDE_UNIT = 1e-5;
/** kursi ilmuwan (lokal lab), menghadap −x */
export const SEAT_POS = new THREE.Vector3(LAB_X0 + 1.12, 0, 1.15);
/** tabung spesimen: pusat otak (lokal lab) */
export const TANK_BRAIN = new THREE.Vector3(0, 1.52, 0.2);
